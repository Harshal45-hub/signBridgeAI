package com.signbridgeai.bridge

import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.signbridgeai.camera.SignCameraView

class SignCameraViewManager : SimpleViewManager<SignCameraView>() {

  override fun getName(): String = "SignCameraView"

  override fun createViewInstance(reactContext: ThemedReactContext): SignCameraView {
    return SignCameraView(reactContext)
  }

  @ReactProp(name = "isActive", defaultBoolean = false)
  fun setIsActive(view: SignCameraView, isActive: Boolean) {
    view.setCameraActive(isActive)
  }

  @ReactProp(name = "isFrontCamera", defaultBoolean = true)
  fun setIsFrontCamera(view: SignCameraView, isFrontCamera: Boolean) {
    view.setFrontCamera(isFrontCamera)
  }

  @ReactProp(name = "extractLandmarks", defaultBoolean = true)
  fun setExtractLandmarks(view: SignCameraView, extractLandmarks: Boolean) {
    view.setExtractLandmarks(extractLandmarks)
  }
}
