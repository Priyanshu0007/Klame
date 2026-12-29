#!/bin/bash
# Builds the small OpenCV that Android's page scanner uses, and puts it in ../android.
# The published one has every module and is about 24 MB. The scanner needs three of them, and JPEG.
#
#   ./build.sh [folder to build in]
#
# Needs git, python3, a JDK, and the Android SDK with the NDK and CMake below.
set -euo pipefail

VERSION=4.14.0
COMMIT=0654a42e19215ef25b1d367d822f3c630447e7c7
MODULES=core,imgproc,imgcodecs
ABIS=(arm64-v8a armeabi-v7a x86_64)
NDK_VERSION=27.1.12297006
CMAKE_VERSION=3.22.1
MIN_SDK=24

SDK="${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}"
NDK="$SDK/ndk/$NDK_VERSION"
CMAKE="$SDK/cmake/$CMAKE_VERSION/bin"
ANDROID="$(cd "$(dirname "$0")/../android" && pwd)"
WORK="${1:-$(mktemp -d)}"
CORES="$(getconf _NPROCESSORS_ONLN)"
JOBS="${JOBS:-$(((CORES + ${#ABIS[@]} - 1) / ${#ABIS[@]}))}"

mkdir -p "$WORK"
WORK="$(cd "$WORK" && pwd)"
if [ ! -d "$WORK/src" ]; then
  git -c advice.detachedHead=false clone -q --depth 1 --branch "$VERSION" https://github.com/opencv/opencv.git "$WORK/src"
fi
[ "$(git -C "$WORK/src" rev-parse HEAD)" = "$COMMIT" ] || { echo "This is not OpenCV $VERSION" >&2; exit 1; }

build() {
  local abi="$1"
  # Error messages name source files. On a Mac, CMake leaves out the /private that `pwd` gives.
  local short="-ffile-prefix-map=$WORK=. -ffile-prefix-map=${WORK#/private}=."
  local options=()
  # Only emulators use this one, so it goes without the copies for newer processors.
  [ "$abi" != x86_64 ] || options+=(-DCPU_DISPATCH=)
  "$CMAKE/cmake" -GNinja -S "$WORK/src" -B "$WORK/$abi" \
    -DCMAKE_MAKE_PROGRAM="$CMAKE/ninja" \
    -DCMAKE_TOOLCHAIN_FILE="$NDK/build/cmake/android.toolchain.cmake" \
    -DCMAKE_BUILD_TYPE=Release \
    -DANDROID_ABI="$abi" -DANDROID_PLATFORM="android-$MIN_SDK" -DANDROID_STL=c++_shared \
    -DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON \
    -DCMAKE_C_FLAGS="$short" -DCMAKE_CXX_FLAGS="$short" \
    -DBUILD_LIST="$MODULES,java,java_bindings_generator" \
    -DBUILD_SHARED_LIBS=OFF -DBUILD_FAT_JAVA_LIB=ON -DOPENCV_SKIP_FAT_JAVA_LIB_LD_RULES=ON \
    -DBUILD_ANDROID_PROJECTS=OFF -DANDROID_PROJECTS_BUILD_TYPE=GRADLE -DBUILD_ANDROID_EXAMPLES=OFF -DBUILD_KOTLIN_EXTENSIONS=OFF \
    -DBUILD_TESTS=OFF -DBUILD_PERF_TESTS=OFF -DBUILD_EXAMPLES=OFF -DBUILD_DOCS=OFF \
    -DBUILD_opencv_apps=OFF \
    -DWITH_JPEG=ON -DBUILD_JPEG=ON \
    -DWITH_PNG=OFF -DWITH_SPNG=OFF -DWITH_TIFF=OFF -DWITH_WEBP=OFF -DWITH_OPENEXR=OFF \
    -DWITH_OPENJPEG=OFF -DWITH_JASPER=OFF -DWITH_AVIF=OFF -DWITH_JPEGXL=OFF -DWITH_GIF=OFF \
    -DWITH_IMGCODEC_HDR=OFF -DWITH_IMGCODEC_SUNRASTER=OFF -DWITH_IMGCODEC_PXM=OFF -DWITH_IMGCODEC_PFM=OFF \
    -DWITH_OPENCL=OFF -DWITH_IPP=OFF -DWITH_ITT=OFF -DWITH_EIGEN=OFF -DWITH_PROTOBUF=OFF \
    -DWITH_TBB=ON -DPARALLEL_ENABLE_PLUGINS=OFF -DOPENCV_DOWNLOAD_PATH="$WORK/$abi-downloads" -DWITH_ANDROID_MEDIANDK=OFF \
    ${options[@]+"${options[@]}"} >"$WORK/$abi.log" 2>&1
  # Without TBB, finding a page takes almost twice as long. OpenCV goes on without it if the download fails.
  grep -q "Parallel framework: *TBB" "$WORK/$abi.log" || { echo "TBB is missing" >>"$WORK/$abi.log"; exit 1; }
  # OpenCV writes how and where it was built into the library, with the paths of this computer.
  sed -i.bak "s#\"[^\"]*/$abi[^\"]*\"#\"\"#" "$WORK/$abi/opencv_data_config.hpp"
  echo "\"OpenCV $VERSION: $MODULES\\n\"" >"$WORK/$abi/modules/core/version_string.inc"
  "$CMAKE/ninja" -C "$WORK/$abi" -j "$JOBS" opencv_java >>"$WORK/$abi.log" 2>&1
  local strip
  strip="$(echo "$NDK"/toolchains/llvm/prebuilt/*/bin/llvm-strip)"
  mkdir -p "$ANDROID/src/main/jniLibs/$abi"
  "$strip" --strip-unneeded -o "$ANDROID/src/main/jniLibs/$abi/libopencv_java4.so" \
    "$(find "$WORK/$abi" -name libopencv_java4.so | head -1)"
}

builds=()
for abi in "${ABIS[@]}"; do
  build "$abi" &
  builds+=($!)
done
failed=0
for index in "${!ABIS[@]}"; do
  wait "${builds[$index]}" || { echo "${ABIS[$index]} failed:" >&2; tail -20 "$WORK/${ABIS[$index]}.log" >&2; failed=1; }
done
[ "$failed" = 0 ] || exit 1

# The Java side is the same for every kind of processor. Only the loader is needed of what is for Android.
java="$WORK/java"
gen="$WORK/${ABIS[0]}/modules/java_bindings_generator/gen"
rm -rf "$java"
mkdir -p "$java/classes" "$ANDROID/libs"
loader="$(find "$WORK/${ABIS[0]}" -name OpenCVLoader.java | head -1)"
find "$gen/java/org/opencv" -name '*.java' -not -path '*/osgi/*' >"$java/sources"
echo "$gen/android/java/org/opencv/android/StaticHelper.java" >>"$java/sources"
echo "$loader" >>"$java/sources"
javac -nowarn -Xlint:none -g:none --release 17 -encoding UTF-8 \
  -classpath "$(ls -d "$SDK"/platforms/android-*/android.jar | tail -1)" -d "$java/classes" @"$java/sources"
jar --create --no-manifest --date 2026-07-17T00:00:00Z --file "$ANDROID/libs/opencv.jar" -C "$java/classes" org
cp "$WORK/src/LICENSE" "$ANDROID/libs/opencv.LICENSE"

ls -l "$ANDROID"/libs "$ANDROID"/src/main/jniLibs/*/libopencv_java4.so
