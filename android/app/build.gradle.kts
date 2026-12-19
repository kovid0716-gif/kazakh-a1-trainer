plugins {
    id("com.android.application")
}

// The workflow passes versions counted from the git history.
fun prop(name: String, default: String): String = providers.gradleProperty(name).getOrElse(default)
val updates = prop("updates", "https://github.com/kovid0716-gif/kazakh-a1-trainer/releases/latest/download/update.json")

android {
    namespace = "io.github.kovid0716_gif.a1"
    compileSdk = 36

    defaultConfig {
        // Phones know the app by this name and by the signing key, neither can ever be changed
        applicationId = "io.github.kovid0716_gif.a1"
        minSdk = 26
        targetSdk = 36
        versionCode = prop("appCode", "1").toInt()
        versionName = "1." + prop("appCode", "1")
        buildConfigField("int", "PAGE", prop("page", "1"))
        buildConfigField("String", "UPDATES", "\"$updates\"")
        // The emulator test builds the app with a plain http address of its own server
        val test = updates.startsWith("http:")
        buildConfigField("boolean", "TEST", test.toString())
        manifestPlaceholders["cleartext"] = test.toString()
    }

    signingConfigs {
        create("release") {
            System.getenv("KEYSTORE_PATH")?.let {
                storeFile = file(it)
                storePassword = System.getenv("KEYSTORE_PASSWORD")
                keyAlias = "a1"
                keyPassword = System.getenv("KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
    buildFeatures { buildConfig = true }
    dependenciesInfo {
        includeInApk = false
        includeInBundle = false
    }
}

dependencies {
    implementation("androidx.activity:activity:1.10.1")
    implementation("androidx.core:core:1.16.0")
}

/** Puts the site's index.html into the APK, so the trainer works offline from the first launch. */
abstract class CopyPage : DefaultTask() {
    @get:InputFile
    abstract val page: RegularFileProperty

    @get:OutputDirectory
    abstract val out: DirectoryProperty

    @TaskAction
    fun copy() {
        page.get().asFile.copyTo(out.get().file("index.html").asFile, overwrite = true)
    }
}

androidComponents {
    onVariants { variant ->
        val copy = tasks.register<CopyPage>("copy${variant.name.replaceFirstChar { it.uppercase() }}Page") {
            page.set(rootProject.layout.projectDirectory.file("../index.html"))
        }
        variant.sources.assets?.addGeneratedSourceDirectory(copy, CopyPage::out)
    }
}
