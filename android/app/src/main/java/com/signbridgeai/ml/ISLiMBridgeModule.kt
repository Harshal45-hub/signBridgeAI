package com.signbridgeai.ml

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import java.util.concurrent.Executors

class ISLiMBridgeModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val engine = ISLiMInferenceEngine(reactContext.applicationContext)
  private val executor = Executors.newSingleThreadExecutor()

  override fun getName(): String = "SignBridgeISLiM"

  @ReactMethod
  fun initialize(promise: Promise) {
    executor.execute {
      val ready = engine.initialize()
      val map = Arguments.createMap().apply {
        putBoolean("ready", ready)
        putString("error", engine.getLoadError())
      }
      promise.resolve(map)
    }
  }

  @ReactMethod
  fun appendLandmarkFrame(keypoints94x4: ReadableArray) {
    val size = keypoints94x4.size()
    if (size != 94 * 4) return
    val arr = FloatArray(size)
    for (i in 0 until size) {
      arr[i] = keypoints94x4.getDouble(i).toFloat()
    }
    engine.appendFrame(arr)
  }

  @ReactMethod
  fun runTranslation(isFinal: Boolean, promise: Promise) {
    executor.execute {
      try {
        val res = engine.translateBuffer(isFinal)
        promise.resolve(toWritableMap(res))
      } catch (e: Exception) {
        promise.reject("ISLIM_INFERENCE_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun runSampleDiagnostic(sampleIndex: Int, promise: Promise) {
    executor.execute {
      try {
        val res = engine.runSampleDiagnostic(sampleIndex)
        promise.resolve(toWritableMap(res))
      } catch (e: Exception) {
        promise.reject("ISLIM_SAMPLE_ERROR", e.message, e)
      }
    }
  }

  private fun toWritableMap(res: ISLiMTranslationResult): WritableMap {
    return Arguments.createMap().apply {
      putString("utteranceId", res.utteranceId)
      putString("recognizedText", res.recognizedText)
      putString("rawTokenIds", res.rawTokenIds)
      putDouble("confidence", res.confidence)
      putString("status", res.status)
      putString("language", "en")
      putBoolean("requiresConfirmation", res.requiresConfirmation)
      putDouble("preprocessMs", res.preprocessMs)
      putDouble("encoderMs", res.encoderMs)
      putDouble("decoderMs", res.decoderMs)
      putDouble("totalMs", res.totalMs)
      putInt("frameCount", res.frameCount)
      putInt("faceActiveFrames", res.faceActiveFrames)
      putBoolean("modelFacialInputActive", res.modelFacialInputActive)
      putBoolean("landmarksChanging", res.landmarksChanging)
      if (res.tensorStats != null) {
        putMap("tensorStats", Arguments.createMap().apply {
          putDouble("min", res.tensorStats.min)
          putDouble("max", res.tensorStats.max)
          putDouble("mean", res.tensorStats.mean)
          putDouble("std", res.tensorStats.std)
          putDouble("nonZeroPct", res.tensorStats.nonZeroPct)
          putBoolean("hasNaN", res.tensorStats.hasNaN)
          putString("hash", res.tensorStats.hash)
          putBoolean("changing", res.tensorStats.changing)
        })
      }
    }
  }

  @ReactMethod
  fun resetSequence() {
    engine.resetSequence()
  }

  @ReactMethod
  fun getBufferSize(promise: Promise) {
    promise.resolve(engine.getBufferSize())
  }

  @ReactMethod
  fun release() {
    executor.execute {
      engine.release()
    }
  }

  override fun invalidate() {
    engine.release()
    executor.shutdown()
    super.invalidate()
  }
}
