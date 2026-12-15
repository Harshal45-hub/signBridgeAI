package com.signbridgeai.bridge

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager
import com.signbridgeai.ml.ISLiMBridgeModule
import com.signbridgeai.speech.SpeechBridgeModule

class SignBridgePackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
    return listOf(
      SpeechBridgeModule(reactContext),
      ISLiMBridgeModule(reactContext),
    )
  }

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
    return listOf(SignCameraViewManager())
  }
}
