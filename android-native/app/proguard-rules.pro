# Add project specific ProGuard rules here.

# ---------------------------------------------------------------------------
# Gson field-name reflection (DuskVorn's entire API surface)
# ---------------------------------------------------------------------------
# Every request/response model in this app (com.duskvorn.social.mobile.network,
# .data, .solana, and several Socket.IO payload classes under .ui.*) is
# (de)serialized by Gson via plain reflection on the Kotlin property names.
# Gson matches JSON keys to field names by string comparison, so if R8
# renames a field, Gson silently stops populating it (the field goes
# null/default, not a crash). Keep model field names stable while allowing
# R8 to rename classes and methods and strip unused code.
-keepclassmembers class com.duskvorn.social.mobile.** {
    <fields>;
}

# Gson's documented minimum ProGuard rules.
-keepattributes Signature
-keepattributes *Annotation*
-keep class com.google.gson.reflect.TypeToken
-keep class * extends com.google.gson.reflect.TypeToken
-keep class * implements com.google.gson.TypeAdapter
-keep class * implements com.google.gson.TypeAdapterFactory
-dontwarn sun.misc.**

# ---------------------------------------------------------------------------
# Retrofit / OkHttp
# ---------------------------------------------------------------------------
# Retrofit reads method/parameter annotations and generic signatures at runtime.
-keepattributes RuntimeVisibleAnnotations,RuntimeVisibleParameterAnnotations
-keepattributes Exceptions,InnerClasses,EnclosingMethod
-keep interface com.duskvorn.social.mobile.network.** { *; }
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn retrofit2.**

# ---------------------------------------------------------------------------
# Socket.IO (realtime messages, typing, presence, calls, DuskVorn Live)
# ---------------------------------------------------------------------------
-keep class io.socket.** { *; }
-dontwarn io.socket.**
-dontwarn org.json.**

# ---------------------------------------------------------------------------
# LiveKit / WebRTC (DuskVorn Live audio & video rooms, 1:1 calling)
# ---------------------------------------------------------------------------
-keep class org.webrtc.** { *; }
-dontwarn org.webrtc.**
-keep class io.livekit.android.** { *; }
-keep class livekit.** { *; }
-dontwarn livekit.**

# ---------------------------------------------------------------------------
# Solana (Mobile Wallet Adapter, DuskVorn Launchpad)
# ---------------------------------------------------------------------------
-keep class com.solana.** { *; }
-dontwarn com.solana.**

# The Mobile Wallet Adapter client's buffer shim (com.funkatronics.buffer,
# a transitive dependency, not imported directly anywhere in this app) calls
# into com.ditchoom.buffer.BufferFactoryJvm, a Kotlin-Multiplatform JVM-target
# class that is genuinely absent from the resolved Android classpath. Since
# the class does not exist on this classpath, it cannot be loaded at runtime
# on Android either; -dontwarn is R8's documented remedy for this case.
-dontwarn com.funkatronics.buffer.**
-dontwarn com.ditchoom.buffer.**
