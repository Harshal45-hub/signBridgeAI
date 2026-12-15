package com.signbridgeai.ml

import android.content.Context
import android.os.SystemClock
import android.util.Log
import org.json.JSONObject
import org.pytorch.IValue
import org.pytorch.LiteModuleLoader
import org.pytorch.Module
import org.pytorch.Tensor
import java.io.File
import java.io.FileOutputStream
import java.util.UUID
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.sqrt

data class TensorStats(
  val min: Double,
  val max: Double,
  val mean: Double,
  val std: Double,
  val nonZeroPct: Double,
  val hasNaN: Boolean,
  val hash: String,
  val changing: Boolean,
)

data class ISLiMTranslationResult(
  val utteranceId: String,
  val recognizedText: String,
  val rawTokenIds: String,
  val confidence: Double,
  val status: String,
  val requiresConfirmation: Boolean,
  val preprocessMs: Double,
  val encoderMs: Double,
  val decoderMs: Double,
  val totalMs: Double,
  val frameCount: Int,
  val faceActiveFrames: Int,
  val modelFacialInputActive: Boolean,
  val landmarksChanging: Boolean,
  val tensorStats: TensorStats?,
)

/**
 * On-device PyTorch Mobile Lite runner for ISLiM (encoder_traced.ptl + T5-small decoder .ptl).
 * Runs all inference off the UI thread.
 */
class ISLiMInferenceEngine(private val context: Context) {

  private var encoderModule: Module? = null
  private var t5EncoderModule: Module? = null
  private var t5FirstStepModule: Module? = null
  private var t5StepModule: Module? = null
  private var t5LmHeadModule: Module? = null
  private var keypointsSampleModule: Module? = null
  private var idToToken: Map<Int, String> = emptyMap()
  private var isLoaded = false
  private var loadError: String? = null

  private val frameBuffer = ArrayList<FloatArray>(MAX_FRAMES)
  private var lastValidFace: FloatArray? = null
  private var faceDropStreak = 0
  private var lastFrameArr: FloatArray? = null
  private var lastLandmarksChanging = false
  private var lastTensorHash = ""

  @Synchronized
  fun initialize(): Boolean {
    if (isLoaded) return true
    return try {
      val modelsDir = File(context.filesDir, "slt_models")
      if (!modelsDir.exists()) modelsDir.mkdirs()

      encoderModule = LiteModuleLoader.load(copyAssetIfNeeded("slt_models/encoder_traced.ptl", modelsDir))
      t5EncoderModule = LiteModuleLoader.load(copyAssetIfNeeded("slt_models/t5_encoder.ptl", modelsDir))
      t5FirstStepModule = LiteModuleLoader.load(copyAssetIfNeeded("slt_models/t5_decoder_first_step.ptl", modelsDir))
      t5StepModule = LiteModuleLoader.load(copyAssetIfNeeded("slt_models/t5_decoder_step.ptl", modelsDir))
      t5LmHeadModule = LiteModuleLoader.load(copyAssetIfNeeded("slt_models/t5_lm_head.ptl", modelsDir))

      val vocabFile = File(copyAssetIfNeeded("slt_models/vocab.json", modelsDir))
      val vocabJson = JSONObject(vocabFile.readText(Charsets.UTF_8))
      val map = HashMap<Int, String>(vocabJson.length())
      val keys = vocabJson.keys()
      while (keys.hasNext()) {
        val k = keys.next()
        val id = k.toIntOrNull()
        if (id != null) {
          map[id] = vocabJson.getString(k)
        } else {
          map[vocabJson.getInt(k)] = k
        }
      }
      idToToken = map
      isLoaded = true
      loadError = null
      Log.d(TAG, "ISLiM mobile models loaded (${idToToken.size} vocab tokens)")
      true
    } catch (e: Exception) {
      loadError = e.message ?: "Failed to load ISLiM .ptl models"
      Log.e(TAG, "ISLiM init failed", e)
      false
    }
  }

  fun getLoadError(): String? = loadError

  fun isReady(): Boolean = isLoaded

  fun areLandmarksChanging(): Boolean = lastLandmarksChanging

  @Synchronized
  fun appendFrame(flat94x4: FloatArray) {
    if (flat94x4.size != NUM_KEYPOINTS * COORDS) return
    val copy = flat94x4.copyOf()

    // Track whether hand + pose landmarks actually changed vs previous frame
    if (lastFrameArr != null) {
      var diff = 0f
      for (i in 0 until 48 * COORDS) {
        diff += abs(copy[i] - lastFrameArr!![i])
      }
      lastLandmarksChanging = diff > 1e-3f
    }
    lastFrameArr = copy.copyOf()

    // Carry forward up to 2 dropped face frames
    val faceStart = 48 * COORDS
    var hasFace = false
    for (i in faceStart until copy.size step COORDS) {
      if (copy[i + 3] > 0f) {
        hasFace = true
        break
      }
    }
    if (hasFace) {
      lastValidFace = copy.copyOfRange(faceStart, copy.size)
      faceDropStreak = 0
    } else if (lastValidFace != null && faceDropStreak < 2) {
      System.arraycopy(lastValidFace!!, 0, copy, faceStart, lastValidFace!!.size)
      faceDropStreak += 1
    }

    if (frameBuffer.size >= MAX_FRAMES) {
      frameBuffer.removeAt(0)
    }
    frameBuffer.add(copy)
  }

  @Synchronized
  fun getBufferSize(): Int = frameBuffer.size

  @Synchronized
  fun resetSequence() {
    frameBuffer.clear()
    lastValidFace = null
    faceDropStreak = 0
  }

  @Synchronized
  fun runSampleDiagnostic(sampleIndex: Int): ISLiMTranslationResult {
    val tStart = SystemClock.elapsedRealtime()
    if (!isLoaded && !initialize()) {
      return unavailableResult(tStart, 0)
    }
    if (keypointsSampleModule == null) {
      val modelsDir = File(context.filesDir, "slt_models")
      keypointsSampleModule = LiteModuleLoader.load(
        copyAssetIfNeeded("slt_models/keypoints_module.ptl", modelsDir)
      )
    }
    val tPre0 = SystemClock.elapsedRealtime()
    val idxTensor = Tensor.fromBlob(longArrayOf(sampleIndex.toLong()), longArrayOf(1L))
    val kpTensor = keypointsSampleModule!!.forward(IValue.from(idxTensor)).toTensor()
    val preprocessMs = (SystemClock.elapsedRealtime() - tPre0).toDouble()
    val stats = computeTensorStats(kpTensor.dataAsFloatArray)
    return runInferenceOnTensor(kpTensor, stats, true, preprocessMs, MAX_FRAMES, MAX_FRAMES, tStart)
  }

  @Synchronized
  fun translateBuffer(isFinal: Boolean): ISLiMTranslationResult {
    val tStart = SystemClock.elapsedRealtime()
    if (!isLoaded && !initialize()) {
      return unavailableResult(tStart, frameBuffer.size)
    }

    val snapshot = frameBuffer.toList()
    val faceActiveFrames = countFaceActiveFrames(snapshot)
    if (snapshot.size < MIN_FRAMES) {
      return ISLiMTranslationResult(
        utteranceId = UUID.randomUUID().toString(),
        recognizedText = "",
        rawTokenIds = "[]",
        confidence = 0.0,
        status = "detecting",
        requiresConfirmation = false,
        preprocessMs = 0.0,
        encoderMs = 0.0,
        decoderMs = 0.0,
        totalMs = (SystemClock.elapsedRealtime() - tStart).toDouble(),
        frameCount = snapshot.size,
        faceActiveFrames = faceActiveFrames,
        modelFacialInputActive = faceActiveFrames > 0,
        landmarksChanging = lastLandmarksChanging,
        tensorStats = null,
      )
    }

    val tPre0 = SystemClock.elapsedRealtime()
    val tensorData = buildResampledNormalizedTensor(snapshot)
    val kpTensor = Tensor.fromBlob(tensorData, longArrayOf(1L, 4L, 94L, 128L))
    val stats = computeTensorStats(tensorData)
    val preprocessMs = (SystemClock.elapsedRealtime() - tPre0).toDouble()

    return runInferenceOnTensor(
      kpTensor,
      stats,
      isFinal,
      preprocessMs,
      snapshot.size,
      faceActiveFrames,
      tStart,
    )
  }

  private fun runInferenceOnTensor(
    kpTensor: Tensor,
    stats: TensorStats,
    isFinal: Boolean,
    preprocessMs: Double,
    frameCount: Int,
    faceActiveFrames: Int,
    tStart: Long,
  ): ISLiMTranslationResult {
    val tEnc0 = SystemClock.elapsedRealtime()
    val visOut = encoderModule!!.forward(IValue.from(kpTensor)).toTensor()
    val t5EncHidden = t5EncoderModule!!.forward(IValue.from(visOut)).toTensor()
    val encoderMs = (SystemClock.elapsedRealtime() - tEnc0).toDouble()

    val tDec0 = SystemClock.elapsedRealtime()
    val startIdTensor = Tensor.fromBlob(longArrayOf(0L), longArrayOf(1L, 1L))
    val firstTuple = t5FirstStepModule!!
      .forward(IValue.from(t5EncHidden), IValue.from(startIdTensor))
      .toTuple()

    val firstHidden = firstTuple[0].toTensor()
    var saKeys = firstTuple[1]
    var saVals = firstTuple[2]
    val caKeys = firstTuple[3]
    val caVals = firstTuple[4]

    val firstLogits = t5LmHeadModule!!.forward(IValue.from(firstHidden)).toTensor()
    val firstPick = argmaxWithProb(firstLogits.dataAsFloatArray)

    val generatedIds = ArrayList<Int>(MAX_DECODE_TOKENS)
    val tokenProbs = ArrayList<Double>(MAX_DECODE_TOKENS)
    generatedIds.add(firstPick.first)
    tokenProbs.add(firstPick.second)

    var currentToken = firstPick.first.toLong()
    for (step in 1 until MAX_DECODE_TOKENS) {
      if (currentToken == EOS_TOKEN_ID.toLong()) break
      val nextIdTensor = Tensor.fromBlob(longArrayOf(currentToken), longArrayOf(1L, 1L))
      val stepTuple = t5StepModule!!
        .forward(
          IValue.from(t5EncHidden),
          IValue.from(nextIdTensor),
          saKeys,
          saVals,
          caKeys,
          caVals,
        )
        .toTuple()

      val stepLogits = stepTuple[0].toTensor()
      saKeys = stepTuple[1]
      saVals = stepTuple[2]

      val pick = argmaxWithProb(stepLogits.dataAsFloatArray)
      generatedIds.add(pick.first)
      tokenProbs.add(pick.second)
      currentToken = pick.first.toLong()
    }
    val decoderMs = (SystemClock.elapsedRealtime() - tDec0).toDouble()

    val decodedText = decodeTokens(generatedIds)
    val meanConf = if (tokenProbs.isNotEmpty()) tokenProbs.average() else 0.0
    val totalMs = (SystemClock.elapsedRealtime() - tStart).toDouble()

    val isUncertain = decodedText.isBlank() || meanConf < UNCERTAIN_CONFIDENCE
    val finalStatus = when {
      isUncertain -> "uncertain"
      isFinal -> "final"
      else -> "partial"
    }

    Log.d(
      TAG,
      "ISLiM infer(${totalMs.toInt()}ms) nz=${String.format("%.1f", stats.nonZeroPct)}% hash=${stats.hash} ids=$generatedIds text='$decodedText'"
    )

    return ISLiMTranslationResult(
      utteranceId = UUID.randomUUID().toString(),
      recognizedText = decodedText,
      rawTokenIds = generatedIds.toString(),
      confidence = meanConf,
      status = finalStatus,
      requiresConfirmation = meanConf < CONFIRM_CONFIDENCE,
      preprocessMs = preprocessMs,
      encoderMs = encoderMs,
      decoderMs = decoderMs,
      totalMs = totalMs,
      frameCount = frameCount,
      faceActiveFrames = faceActiveFrames,
      modelFacialInputActive = faceActiveFrames > 0,
      landmarksChanging = lastLandmarksChanging,
      tensorStats = stats,
    )
  }

  private fun unavailableResult(tStart: Long, count: Int) = ISLiMTranslationResult(
    utteranceId = UUID.randomUUID().toString(),
    recognizedText = "",
    rawTokenIds = "[]",
    confidence = 0.0,
    status = "unavailable",
    requiresConfirmation = true,
    preprocessMs = 0.0,
    encoderMs = 0.0,
    decoderMs = 0.0,
    totalMs = (SystemClock.elapsedRealtime() - tStart).toDouble(),
    frameCount = count,
    faceActiveFrames = 0,
    modelFacialInputActive = false,
    landmarksChanging = lastLandmarksChanging,
    tensorStats = null,
  )

  private fun computeTensorStats(data: FloatArray): TensorStats {
    if (data.isEmpty()) {
      return TensorStats(0.0, 0.0, 0.0, 0.0, 0.0, false, "0", false)
    }
    var minV = Double.POSITIVE_INFINITY
    var maxV = Double.NEGATIVE_INFINITY
    var sum = 0.0
    var sumSq = 0.0
    var nonZero = 0
    var hasNaN = false
    var hash = 2166136261L

    for (i in data.indices) {
      val v = data[i].toDouble()
      if (v.isNaN() || v.isInfinite()) {
        hasNaN = true
        continue
      }
      if (v < minV) minV = v
      if (v > maxV) maxV = v
      sum += v
      sumSq += v * v
      if (v != 0.0) nonZero += 1
      if (i % 17 == 0) {
        hash = (hash xor java.lang.Float.floatToIntBits(data[i]).toLong()) * 16777619L
      }
    }
    val n = data.size.toDouble()
    val mean = sum / n
    val variance = ((sumSq / n) - (mean * mean)).coerceAtLeast(0.0)
    val std = sqrt(variance)
    val nzPct = (nonZero * 100.0) / n
    val hashHex = java.lang.Long.toHexString(hash and 0xFFFFFFFFL)
    val changing = hashHex != lastTensorHash
    lastTensorHash = hashHex
    return TensorStats(minV, maxV, mean, std, nzPct, hasNaN, hashHex, changing)
  }

  private fun countFaceActiveFrames(frames: List<FloatArray>): Int {
    var count = 0
    val faceStart = 48 * COORDS
    for (f in frames) {
      for (i in faceStart until f.size step COORDS) {
        if (f[i + 3] > 0f) {
          count += 1
          break
        }
      }
    }
    return count
  }

  /**
   * Temporally resamples active signing frames across all 128 time steps (matching ISLiM's
   * ~95-100% non-zero density when encoder_traced.ptl has no padding mask), clamps coords to [0,1],
   * and min-max normalizes valid keypoints before transposing to (1, 4, 94, 128).
   */
  private fun buildResampledNormalizedTensor(frames: List<FloatArray>): FloatArray {
    val tCount = frames.size
    var minX = Float.POSITIVE_INFINITY
    var maxX = Float.NEGATIVE_INFINITY
    var minY = Float.POSITIVE_INFINITY
    var maxY = Float.NEGATIVE_INFINITY
    var minZ = Float.POSITIVE_INFINITY
    var maxZ = Float.NEGATIVE_INFINITY

    for (t in 0 until tCount) {
      val f = frames[t]
      for (k in 0 until NUM_KEYPOINTS) {
        val base = k * COORDS
        if (f[base + 3] <= 0f) continue
        val x = f[base].coerceIn(0f, 1f)
        val y = f[base + 1].coerceIn(0f, 1f)
        val z = f[base + 2].coerceIn(-1f, 1f)
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
        if (z < minZ) minZ = z
        if (z > maxZ) maxZ = z
      }
    }

    if (!minX.isFinite()) {
      return FloatArray(COORDS * NUM_KEYPOINTS * MAX_FRAMES)
    }

    val rangeX = (maxX - minX).let { if (it > 1e-8f) it else 1f }
    val rangeY = (maxY - minY).let { if (it > 1e-8f) it else 1f }
    val rangeZ = (maxZ - minZ).let { if (it > 1e-8f) it else 1f }

    val out = FloatArray(COORDS * NUM_KEYPOINTS * MAX_FRAMES)
    val kpStride = MAX_FRAMES
    val chStride = NUM_KEYPOINTS * MAX_FRAMES

    for (t in 0 until MAX_FRAMES) {
      val srcIdx = if (tCount <= 1) 0 else (t * (tCount - 1)) / (MAX_FRAMES - 1)
      val f = frames[srcIdx]
      for (k in 0 until NUM_KEYPOINTS) {
        val base = k * COORDS
        val vis = f[base + 3]
        if (vis <= 0f) continue

        val nx = (f[base].coerceIn(0f, 1f) - minX) / rangeX
        val ny = (f[base + 1].coerceIn(0f, 1f) - minY) / rangeY
        val nz = (f[base + 2].coerceIn(-1f, 1f) - minZ) / rangeZ

        val idxBase = k * kpStride + t
        out[0 * chStride + idxBase] = nx
        out[1 * chStride + idxBase] = ny
        out[2 * chStride + idxBase] = nz
        out[3 * chStride + idxBase] = vis
      }
    }
    return out
  }

  private fun argmaxWithProb(logits: FloatArray): Pair<Int, Double> {
    if (logits.isEmpty()) return Pair(EOS_TOKEN_ID, 0.0)
    var bestIdx = 0
    var maxVal = logits[0]
    for (i in 1 until logits.size) {
      if (logits[i] > maxVal) {
        maxVal = logits[i]
        bestIdx = i
      }
    }
    var sumExp = 0.0
    for (v in logits) {
      sumExp += exp((v - maxVal).toDouble())
    }
    val prob = if (sumExp > 0.0) 1.0 / sumExp else 0.0
    return Pair(bestIdx, prob)
  }

  private fun decodeTokens(ids: List<Int>): String {
    val sb = StringBuilder()
    for (id in ids) {
      if (id == EOS_TOKEN_ID) break
      if (id == PAD_TOKEN_ID) continue
      val tok = idToToken[id] ?: continue
      sb.append(tok)
    }
    return sb.toString().replace("\u2581", " ").trim()
  }

  private fun copyAssetIfNeeded(assetPath: String, targetDir: File): String {
    val name = File(assetPath).name
    val outFile = File(targetDir, name)
    if (outFile.exists() && outFile.length() > 0) {
      return outFile.absolutePath
    }
    context.assets.open(assetPath).use { input ->
      FileOutputStream(outFile).use { output ->
        val buffer = ByteArray(16 * 1024)
        var read: Int
        while (input.read(buffer).also { read = it } != -1) {
          output.write(buffer, 0, read)
        }
        output.flush()
      }
    }
    return outFile.absolutePath
  }

  @Synchronized
  fun release() {
    encoderModule?.destroy()
    encoderModule = null
    t5EncoderModule?.destroy()
    t5EncoderModule = null
    t5FirstStepModule?.destroy()
    t5FirstStepModule = null
    t5StepModule?.destroy()
    t5StepModule = null
    t5LmHeadModule?.destroy()
    t5LmHeadModule = null
    keypointsSampleModule?.destroy()
    keypointsSampleModule = null
    frameBuffer.clear()
    lastValidFace = null
    lastFrameArr = null
    isLoaded = false
  }

  companion object {
    private const val TAG = "ISLiMEngine"
    private const val NUM_KEYPOINTS = 94
    private const val COORDS = 4
    private const val MAX_FRAMES = 128
    private const val MIN_FRAMES = 12
    private const val MAX_DECODE_TOKENS = 28
    private const val PAD_TOKEN_ID = 0
    private const val EOS_TOKEN_ID = 1
    private const val UNCERTAIN_CONFIDENCE = 0.25
    private const val CONFIRM_CONFIDENCE = 0.55
  }
}
