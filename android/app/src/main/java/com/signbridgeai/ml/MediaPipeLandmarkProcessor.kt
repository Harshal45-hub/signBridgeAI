package com.signbridgeai.ml

import android.content.Context
import android.graphics.Bitmap
import android.os.SystemClock
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarker
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker
import kotlin.math.atan2
import kotlin.math.sqrt

/**
 * Extracts ISLiM's exact 94 MediaPipe Holistic keypoints (x, y, z, visibility):
 *   0-5:   Pose (L/R Shoulder, L/R Elbow, L/R Hip)
 *   6-26:  Left Hand (21)
 *   27-47: Right Hand (21)
 *   48-67: Face Lips (20)
 *   68-83: Face Eyes (16)
 *   84-93: Face Eyebrows (10)
 * Also emits grouped face landmarks, head orientation, and non-manual blendshape signals.
 */
class MediaPipeLandmarkProcessor(private val context: Context) {

  private var handLandmarker: HandLandmarker? = null
  private var poseLandmarker: PoseLandmarker? = null
  private var faceLandmarker: FaceLandmarker? = null
  private var initError: String? = null

  @Synchronized
  fun initialize(): Boolean {
    if (handLandmarker != null && poseLandmarker != null && faceLandmarker != null) {
      return true
    }
    return try {
      handLandmarker = HandLandmarker.createFromOptions(
        context,
        HandLandmarker.HandLandmarkerOptions.builder()
          .setBaseOptions(BaseOptions.builder().setModelAssetPath("hand_landmarker.task").build())
          .setNumHands(2)
          .setMinHandDetectionConfidence(0.5f)
          .setMinHandPresenceConfidence(0.5f)
          .setMinTrackingConfidence(0.5f)
          .setRunningMode(RunningMode.IMAGE)
          .build()
      )

      poseLandmarker = PoseLandmarker.createFromOptions(
        context,
        PoseLandmarker.PoseLandmarkerOptions.builder()
          .setBaseOptions(BaseOptions.builder().setModelAssetPath("pose_landmarker_lite.task").build())
          .setMinPoseDetectionConfidence(0.5f)
          .setMinPosePresenceConfidence(0.5f)
          .setMinTrackingConfidence(0.5f)
          .setRunningMode(RunningMode.IMAGE)
          .build()
      )

      faceLandmarker = FaceLandmarker.createFromOptions(
        context,
        FaceLandmarker.FaceLandmarkerOptions.builder()
          .setBaseOptions(BaseOptions.builder().setModelAssetPath("face_landmarker.task").build())
          .setNumFaces(1)
          .setMinFaceDetectionConfidence(0.45f)
          .setMinFacePresenceConfidence(0.45f)
          .setMinTrackingConfidence(0.45f)
          .setOutputFaceBlendshapes(true)
          .setOutputFacialTransformationMatrixes(true)
          .setRunningMode(RunningMode.IMAGE)
          .build()
      )

      initError = null
      true
    } catch (e: Exception) {
      initError = e.message ?: "Failed to initialize MediaPipe holistic landmarkers"
      false
    }
  }

  fun getInitError(): String? = initError

  fun processBitmap(bitmap: Bitmap): WritableMap {
    val startMs = SystemClock.elapsedRealtime()
    val result = Arguments.createMap()

    if (!initialize()) {
      result.putBoolean("ready", false)
      result.putString("error", initError ?: "MediaPipe models unavailable")
      return result
    }

    val mpImage = BitmapImageBuilder(bitmap).build()
    val handResult = handLandmarker?.detect(mpImage)
    val poseResult = poseLandmarker?.detect(mpImage)
    val faceResult = faceLandmarker?.detect(mpImage)

    val flat94 = FloatArray(94 * 4)
    val handsArray: WritableArray = Arguments.createArray()
    val handednessArray: WritableArray = Arguments.createArray()

    // 0-5: Pose landmarks
    val poseLms = poseResult?.landmarks()?.firstOrNull()
    val poseArray: WritableArray = Arguments.createArray()
    if (poseLms != null) {
      POSE_INDICES.forEachIndexed { outIdx, mpIdx ->
        val lm = poseLms.getOrNull(mpIdx)
        if (lm != null) {
          val base = outIdx * 4
          flat94[base] = lm.x()
          flat94[base + 1] = lm.y()
          flat94[base + 2] = lm.z()
          flat94[base + 3] = lm.visibility().orElse(1.0f)
        }
      }
      poseLms.forEach { lm ->
        poseArray.pushMap(pointMap(lm.x(), lm.y(), lm.z()))
      }
    }

    // 6-26: Left hand, 27-47: Right hand
    handResult?.landmarks()?.forEachIndexed { idx, handLms ->
      val label = handResult.handednesses().getOrNull(idx)?.firstOrNull()?.categoryName() ?: "Unknown"
      handednessArray.pushString(label)
      val slotOffset = if (label.equals("Left", ignoreCase = true)) 6 else 27

      val pts = Arguments.createArray()
      handLms.forEachIndexed { lmIdx, lm ->
        if (lmIdx < 21) {
          val base = (slotOffset + lmIdx) * 4
          flat94[base] = lm.x()
          flat94[base + 1] = lm.y()
          flat94[base + 2] = lm.z()
          flat94[base + 3] = 1.0f
        }
        pts.pushMap(pointMap(lm.x(), lm.y(), lm.z()))
      }
      handsArray.pushArray(pts)
    }

    // 48-93: Face landmarks (20 lips + 16 eyes + 10 eyebrows)
    val faceLms = faceResult?.faceLandmarks()?.firstOrNull()
    val faceLipsArray: WritableArray = Arguments.createArray()
    val faceEyesArray: WritableArray = Arguments.createArray()
    val faceEyebrowsArray: WritableArray = Arguments.createArray()

    if (faceLms != null) {
      FACE_LIPS.forEachIndexed { i, mpIdx ->
        val lm = faceLms.getOrNull(mpIdx) ?: return@forEachIndexed
        val base = (48 + i) * 4
        flat94[base] = lm.x()
        flat94[base + 1] = lm.y()
        flat94[base + 2] = lm.z()
        flat94[base + 3] = if (lm.z() > -0.5f) 1.0f else 0.5f
        faceLipsArray.pushMap(pointMap(lm.x(), lm.y(), lm.z()))
      }
      FACE_EYES.forEachIndexed { i, mpIdx ->
        val lm = faceLms.getOrNull(mpIdx) ?: return@forEachIndexed
        val base = (68 + i) * 4
        flat94[base] = lm.x()
        flat94[base + 1] = lm.y()
        flat94[base + 2] = lm.z()
        flat94[base + 3] = if (lm.z() > -0.5f) 1.0f else 0.5f
        faceEyesArray.pushMap(pointMap(lm.x(), lm.y(), lm.z()))
      }
      FACE_EYEBROWS.forEachIndexed { i, mpIdx ->
        val lm = faceLms.getOrNull(mpIdx) ?: return@forEachIndexed
        val base = (84 + i) * 4
        flat94[base] = lm.x()
        flat94[base + 1] = lm.y()
        flat94[base + 2] = lm.z()
        flat94[base + 3] = if (lm.z() > -0.5f) 1.0f else 0.5f
        faceEyebrowsArray.pushMap(pointMap(lm.x(), lm.y(), lm.z()))
      }
    }

    // Head orientation (pitch, yaw, roll in degrees) from facial transformation matrix
    val headPoseMap = Arguments.createMap()
    val matrixOpt = faceResult?.facialTransformationMatrixes()
    val matrix = if (matrixOpt != null && matrixOpt.isPresent && matrixOpt.get().isNotEmpty()) {
      matrixOpt.get()[0]
    } else {
      null
    }
    if (matrix != null && matrix.size >= 16) {
      val r00 = matrix[0].toDouble()
      val r10 = matrix[4].toDouble()
      val r20 = matrix[8].toDouble()
      val r21 = matrix[9].toDouble()
      val r22 = matrix[10].toDouble()
      val sy = sqrt(r00 * r00 + r10 * r10)
      val pitch = Math.toDegrees(atan2(r21, r22))
      val yaw = Math.toDegrees(atan2(-r20, sy))
      val roll = Math.toDegrees(atan2(r10, r00))
      headPoseMap.putDouble("pitch", pitch)
      headPoseMap.putDouble("yaw", yaw)
      headPoseMap.putDouble("roll", roll)
    }

    // Non-manual linguistic signals from FaceBlendshapes
    val nonManualMap = Arguments.createMap()
    val blendOpt = faceResult?.faceBlendshapes()
    val blendList = if (blendOpt != null && blendOpt.isPresent && blendOpt.get().isNotEmpty()) {
      blendOpt.get()[0]
    } else {
      null
    }
    if (blendList != null) {
      val scores = HashMap<String, Double>(blendList.size)
      for (cat in blendList) {
        scores[cat.categoryName()] = cat.score().toDouble()
      }
      val browRaise = ((scores["browInnerUp"] ?: 0.0) +
        (scores["browOuterUpLeft"] ?: 0.0) +
        (scores["browOuterUpRight"] ?: 0.0)) / 3.0
      val browFurrow = ((scores["browDownLeft"] ?: 0.0) + (scores["browDownRight"] ?: 0.0)) / 2.0
      val mouthOpen = scores["jawOpen"] ?: 0.0
      val eyeBlink = ((scores["eyeBlinkLeft"] ?: 0.0) + (scores["eyeBlinkRight"] ?: 0.0)) / 2.0
      nonManualMap.putDouble("browRaise", browRaise)
      nonManualMap.putDouble("browFurrow", browFurrow)
      nonManualMap.putDouble("mouthOpen", mouthOpen)
      nonManualMap.putDouble("eyeBlink", eyeBlink)
    }

    val flatArray: WritableArray = Arguments.createArray()
    for (v in flat94) {
      flatArray.pushDouble(v.toDouble())
    }

    val latencyMs = SystemClock.elapsedRealtime() - startMs
    result.putBoolean("ready", true)
    result.putInt("handCount", handsArray.size())
    result.putInt("posePointCount", poseArray.size())
    result.putBoolean("faceDetected", faceLms != null)
    result.putInt("facePointCount", faceLipsArray.size() + faceEyesArray.size() + faceEyebrowsArray.size())
    result.putArray("hands", handsArray)
    result.putArray("handedness", handednessArray)
    result.putArray("pose", poseArray)
    result.putArray("faceLips", faceLipsArray)
    result.putArray("faceEyes", faceEyesArray)
    result.putArray("faceEyebrows", faceEyebrowsArray)
    result.putMap("headPose", headPoseMap)
    result.putMap("nonManualSignals", nonManualMap)
    result.putArray("keypoints94x4", flatArray)
    result.putDouble("latencyMs", latencyMs.toDouble())
    result.putDouble("timestamp", System.currentTimeMillis().toDouble())
    return result
  }

  private fun pointMap(x: Float, y: Float, z: Float): WritableMap =
    Arguments.createMap().apply {
      putDouble("x", x.toDouble())
      putDouble("y", y.toDouble())
      putDouble("z", z.toDouble())
    }

  @Synchronized
  fun release() {
    handLandmarker?.close()
    handLandmarker = null
    poseLandmarker?.close()
    poseLandmarker = null
    faceLandmarker?.close()
    faceLandmarker = null
  }

  companion object {
    // LEFT_SHOULDER=11, RIGHT_SHOULDER=12, LEFT_ELBOW=13, RIGHT_ELBOW=14, LEFT_HIP=23, RIGHT_HIP=24
    private val POSE_INDICES = intArrayOf(11, 12, 13, 14, 23, 24)
    private val FACE_LIPS = intArrayOf(61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 95, 88, 178, 87, 14, 78, 308)
    private val FACE_EYES = intArrayOf(33, 133, 160, 158, 153, 144, 145, 246, 362, 263, 387, 385, 380, 373, 374, 249)
    private val FACE_EYEBROWS = intArrayOf(107, 66, 105, 63, 70, 336, 296, 334, 293, 300)
  }
}
