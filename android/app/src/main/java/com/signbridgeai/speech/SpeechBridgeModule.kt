package com.signbridgeai.speech

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.Locale

class SpeechBridgeModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), TextToSpeech.OnInitListener {

  private var tts: TextToSpeech? = null
  private var ttsReady = false
  private var speechRecognizer: SpeechRecognizer? = null
  private val mainHandler = Handler(Looper.getMainLooper())

  override fun getName(): String = "SignBridgeSpeech"

  override fun onInit(status: Int) {
    ttsReady = status == TextToSpeech.SUCCESS
    if (ttsReady) {
      tts?.language = Locale("en", "IN")
      tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
        override fun onStart(utteranceId: String?) {
          emitEvent("SignBridgeTtsState", Arguments.createMap().apply {
            putString("state", "speaking")
            putString("utteranceId", utteranceId ?: "")
          })
        }

        override fun onDone(utteranceId: String?) {
          emitEvent("SignBridgeTtsState", Arguments.createMap().apply {
            putString("state", "done")
            putString("utteranceId", utteranceId ?: "")
          })
        }

        @Deprecated("Deprecated in Java")
        override fun onError(utteranceId: String?) {
          emitEvent("SignBridgeTtsState", Arguments.createMap().apply {
            putString("state", "error")
            putString("utteranceId", utteranceId ?: "")
          })
        }
      })
    }
  }

  @ReactMethod
  fun initTts(promise: Promise) {
    if (tts != null) {
      promise.resolve(ttsReady)
      return
    }
    mainHandler.post {
      try {
        tts = TextToSpeech(reactContext.applicationContext, this)
        promise.resolve(true)
      } catch (e: Exception) {
        promise.reject("TTS_INIT_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun speak(
    text: String,
    utteranceId: String,
    rate: Double,
    languageTag: String,
    pitch: Double,
    promise: Promise
  ) {
    if (text.isBlank()) {
      promise.resolve(false)
      return
    }
    mainHandler.post {
      if (tts == null) {
        tts = TextToSpeech(reactContext.applicationContext, this)
      }
      if (!ttsReady) {
        promise.reject("TTS_NOT_READY", "Android TextToSpeech engine is not initialized yet.")
        return@post
      }
      try {
        val locale = Locale.forLanguageTag(languageTag)
        tts?.language = locale
        tts?.setSpeechRate(rate.toFloat().coerceIn(0.5f, 2.0f))
        tts?.setPitch(pitch.toFloat().coerceIn(0.6f, 1.4f))
        val res = tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId)
        promise.resolve(res == TextToSpeech.SUCCESS)
      } catch (e: Exception) {
        promise.reject("TTS_SPEAK_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun stopSpeaking(promise: Promise) {
    mainHandler.post {
      tts?.stop()
      promise.resolve(true)
    }
  }

  @ReactMethod
  fun isSpeechRecognitionAvailable(promise: Promise) {
    mainHandler.post {
      val available = SpeechRecognizer.isRecognitionAvailable(reactContext.applicationContext)
      promise.resolve(available)
    }
  }

  @ReactMethod
  fun startListening(languageTag: String, promise: Promise) {
    val hasMic = ContextCompat.checkSelfPermission(
      reactContext,
      Manifest.permission.RECORD_AUDIO
    ) == PackageManager.PERMISSION_GRANTED
    if (!hasMic) {
      promise.reject("MIC_PERMISSION_DENIED", "RECORD_AUDIO permission is required.")
      return
    }

    mainHandler.post {
      if (!SpeechRecognizer.isRecognitionAvailable(reactContext.applicationContext)) {
        promise.reject(
          "STT_UNAVAILABLE",
          "No Android SpeechRecognizer service is available on this device."
        )
        return@post
      }

      try {
        speechRecognizer?.destroy()
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(reactContext.applicationContext).apply {
          setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
              emitSttState("listening", null)
            }

            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {
              emitSttState("processing", null)
            }

            override fun onError(error: Int) {
              emitSttState("error", mapSttError(error))
            }

            override fun onResults(results: Bundle?) {
              val text = results
                ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                ?.firstOrNull()
                ?: ""
              emitEvent("SignBridgeSttResult", Arguments.createMap().apply {
                putString("text", text)
                putBoolean("isFinal", true)
              })
            }

            override fun onPartialResults(partialResults: Bundle?) {
              val text = partialResults
                ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                ?.firstOrNull()
                ?: ""
              if (text.isNotEmpty()) {
                emitEvent("SignBridgeSttResult", Arguments.createMap().apply {
                  putString("text", text)
                  putBoolean("isFinal", false)
                })
              }
            }

            override fun onEvent(eventType: Int, params: Bundle?) {}
          })
        }

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
          putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
          putExtra(RecognizerIntent.EXTRA_LANGUAGE, languageTag)
          putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        }
        speechRecognizer?.startListening(intent)
        promise.resolve(true)
      } catch (e: Exception) {
        promise.reject("STT_START_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun stopListening(promise: Promise) {
    mainHandler.post {
      speechRecognizer?.stopListening()
      emitSttState("idle", null)
      promise.resolve(true)
    }
  }

  @ReactMethod
  fun addListener(eventName: String) {}

  @ReactMethod
  fun removeListeners(count: Int) {}

  private fun mapSttError(code: Int): String = when (code) {
    SpeechRecognizer.ERROR_AUDIO -> "Audio recording error"
    SpeechRecognizer.ERROR_CLIENT -> "Client recognition error"
    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone permission denied"
    SpeechRecognizer.ERROR_NETWORK -> "Network error (speech service may require internet)"
    SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Network timeout"
    SpeechRecognizer.ERROR_NO_MATCH -> "No speech matched"
    SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "Speech recognizer busy"
    SpeechRecognizer.ERROR_SERVER -> "Speech recognition server error"
    SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "No speech detected"
    SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED -> "Selected language not supported"
    else -> "Speech recognition error ($code)"
  }

  private fun emitSttState(state: String, errorMessage: String?) {
    val map = Arguments.createMap().apply {
      putString("state", state)
      if (errorMessage != null) {
        putString("error", errorMessage)
      }
    }
    emitEvent("SignBridgeSttState", map)
  }

  private fun emitEvent(name: String, payload: com.facebook.react.bridge.WritableMap) {
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(name, payload)
  }

  override fun invalidate() {
    mainHandler.post {
      speechRecognizer?.destroy()
      speechRecognizer = null
      tts?.stop()
      tts?.shutdown()
      tts = null
    }
    super.invalidate()
  }
}
