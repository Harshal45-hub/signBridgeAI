package com.signbridgeai.camera

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Matrix
import android.os.SystemClock
import android.util.Log
import android.util.Size
import android.widget.FrameLayout
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.signbridgeai.ml.MediaPipeLandmarkProcessor
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Native CameraX view that streams preview to the UI and samples frames (~10 FPS)
 * for MediaPipe hand + pose landmark extraction on a background executor.
 */
class SignCameraView(private val reactContext: ReactContext) : FrameLayout(reactContext) {

  private val previewView = PreviewView(reactContext).apply {
    layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
    scaleType = PreviewView.ScaleType.FILL_CENTER
  }

  private val analysisExecutor: ExecutorService = Executors.newSingleThreadExecutor()
  private val landmarkProcessor = MediaPipeLandmarkProcessor(reactContext.applicationContext)

  private var cameraProvider: ProcessCameraProvider? = null
  private var isActive: Boolean = false
  private var isFrontCamera: Boolean = true
  private var extractLandmarks: Boolean = true
  private var lastProcessedMs: Long = 0L
  private var frameCounter: Long = 0L
  private var isBound: Boolean = false

  init {
    addView(previewView)
  }

  /**
   * React Native swallows child requestLayout() calls during Yoga layout passes.
   * Re-measuring and laying out previewView ensures CameraX PreviewView is never 0x0.
   */
  override fun requestLayout() {
    super.requestLayout()
    post(measureAndLayout)
  }

  private val measureAndLayout = Runnable {
    measure(
      MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY)
    )
    layout(left, top, right, bottom)
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    previewView.layout(0, 0, right - left, bottom - top)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (isActive && !isBound) {
      post { startCamera() }
    }
  }

  fun setCameraActive(active: Boolean) {
    if (isActive == active && isBound == active) return
    isActive = active
    if (active) {
      post { startCamera() }
    } else {
      stopCamera()
    }
  }

  fun setFrontCamera(front: Boolean) {
    if (isFrontCamera == front) return
    isFrontCamera = front
    if (isActive) {
      post { startCamera() }
    }
  }

  fun setExtractLandmarks(enabled: Boolean) {
    extractLandmarks = enabled
  }

  private fun hasCameraPermission(context: Context): Boolean {
    return ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
      PackageManager.PERMISSION_GRANTED
  }

  private fun startCamera() {
    if (!isActive) return
    if (!hasCameraPermission(reactContext)) {
      emitError("Camera permission not granted")
      return
    }

    val lifecycleOwner = reactContext.currentActivity as? LifecycleOwner
    if (lifecycleOwner == null) {
      Log.w(TAG, "No LifecycleOwner yet; will retry when attached")
      return
    }

    val providerFuture = ProcessCameraProvider.getInstance(reactContext)
    providerFuture.addListener({
      try {
        if (!isActive) return@addListener
        val provider = providerFuture.get()
        cameraProvider = provider
        provider.unbindAll()

        val preview = Preview.Builder().build().also {
          it.surfaceProvider = previewView.surfaceProvider
        }

        val selector = if (isFrontCamera) {
          CameraSelector.DEFAULT_FRONT_CAMERA
        } else {
          CameraSelector.DEFAULT_BACK_CAMERA
        }

        val analysis = ImageAnalysis.Builder()
          .setTargetResolution(Size(480, 640))
          .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
          .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
          .build()

        analysis.setAnalyzer(analysisExecutor) { imageProxy ->
          processFrame(imageProxy)
        }

        provider.bindToLifecycle(lifecycleOwner, selector, preview, analysis)
        isBound = true
        post(measureAndLayout)
        Log.d(TAG, "CameraX bound successfully (front=$isFrontCamera)")
      } catch (e: Exception) {
        isBound = false
        Log.e(TAG, "Failed to bind CameraX", e)
        emitError(e.message ?: "Failed to bind CameraX use cases")
      }
    }, ContextCompat.getMainExecutor(reactContext))
  }

  private fun processFrame(imageProxy: ImageProxy) {
    try {
      if (!extractLandmarks) {
        return
      }
      val now = SystemClock.elapsedRealtime()
      if (now - lastProcessedMs < 90L) {
        return
      }
      lastProcessedMs = now

      val bitmap = imageProxy.toBitmap()
      val rotated = rotateBitmap(bitmap, imageProxy.imageInfo.rotationDegrees, isFrontCamera)
      if (rotated !== bitmap) {
        bitmap.recycle()
      }

      frameCounter += 1
      val frameW = rotated.width
      val frameH = rotated.height
      val frameHash = computeBitmapHash(rotated)

      val payload = landmarkProcessor.processBitmap(rotated)
      payload.putDouble("frameId", frameCounter.toDouble())
      payload.putInt("frameWidth", frameW)
      payload.putInt("frameHeight", frameH)
      payload.putString("frameHash", frameHash)
      rotated.recycle()

      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("SignBridgeLandmarks", payload)
    } catch (e: Exception) {
      Log.e(TAG, "Landmark analysis error", e)
      emitError(e.message ?: "Landmark analysis error")
    } finally {
      imageProxy.close()
    }
  }

  private fun computeBitmapHash(bmp: Bitmap): String {
    var hash = 2166136261L
    val w = bmp.width
    val h = bmp.height
    val stepX = (w / 8).coerceAtLeast(1)
    val stepY = (h / 8).coerceAtLeast(1)
    var y = 0
    while (y < h) {
      var x = 0
      while (x < w) {
        hash = (hash xor bmp.getPixel(x, y).toLong()) * 16777619L
        x += stepX
      }
      y += stepY
    }
    return java.lang.Long.toHexString(hash and 0xFFFFFFFFL)
  }

  private fun rotateBitmap(source: Bitmap, rotationDegrees: Int, mirror: Boolean): Bitmap {
    if (rotationDegrees == 0 && !mirror) return source
    val matrix = Matrix().apply {
      if (rotationDegrees != 0) {
        postRotate(rotationDegrees.toFloat())
      }
      if (mirror) {
        postScale(-1f, 1f, source.width / 2f, source.height / 2f)
      }
    }
    return Bitmap.createBitmap(source, 0, 0, source.width, source.height, matrix, true)
  }

  private fun stopCamera() {
    isBound = false
    cameraProvider?.unbindAll()
  }

  private fun emitError(message: String) {
    val map = Arguments.createMap().apply {
      putString("message", message)
    }
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("SignBridgeCameraError", map)
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    stopCamera()
    landmarkProcessor.release()
    analysisExecutor.shutdown()
  }

  companion object {
    private const val TAG = "SignBridgeCamera"
  }
}
