cmake_minimum_required(VERSION 3.9.0)
project(PageScanner)

set(CMAKE_CXX_STANDARD 20)

add_library(PageScanner SHARED src/main/cpp/cpp-adapter.cpp)
include(${CMAKE_SOURCE_DIR}/../nitrogen/generated/android/PageScanner+autolinking.cmake)

find_library(LOG_LIB log)
find_package(react-native-vision-camera REQUIRED)
find_package(react-native-nitro-image REQUIRED)

target_link_libraries(
  PageScanner
  ${LOG_LIB}
  android
  react-native-vision-camera::VisionCamera
  react-native-nitro-image::NitroImage
)
