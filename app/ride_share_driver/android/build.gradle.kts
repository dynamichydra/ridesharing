import com.android.build.api.variant.LibraryAndroidComponentsExtension
import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.dsl.KotlinAndroidProjectExtension

plugins {
    id("com.android.application") apply false
    id("org.jetbrains.kotlin.android") apply false
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    project.evaluationDependsOn(":app")

    // These plugin versions pin SDK 33, below their resolved AndroidX requirements.
    if (name == "connectivity_plus" || name == "otp_autofill") {
        plugins.withId("com.android.library") {
            extensions.configure<LibraryAndroidComponentsExtension> {
                finalizeDsl { android ->
                    // SDK 35+ marks PackageInfo.signatures nullable, which otp_autofill 4.1.0 cannot compile against.
                    android.compileSdk = if (name == "otp_autofill") 34 else 36
                }
            }
        }
    }

    if (name == "stripe_android") {
        // AGP 9 lint resolves the private Tap and Pay SDK from Stripe's compile-only issuing dependency.
        configurations.matching { it.name == "releaseLintChecksClasspath" }.configureEach {
            exclude(group = "com.google.android.gms", module = "play-services-tapandpay")
        }
    }

    // file_picker 11.0.3 skips KGP on AGP 9 even when built-in Kotlin is disabled.
    if (name == "file_picker" && providers.gradleProperty("android.builtInKotlin").orNull == "false") {
        plugins.withId("com.android.library") {
            pluginManager.apply("org.jetbrains.kotlin.android")
            extensions.configure<KotlinAndroidProjectExtension> {
                compilerOptions.jvmTarget.set(JvmTarget.JVM_17)
            }
        }
    }
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
