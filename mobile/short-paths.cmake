# Instruct CMake to hash long object paths even if the Android plugin overrides its default.
set(CMAKE_OBJECT_PATH_MAX 256 CACHE STRING "Limit generated object paths on Windows" FORCE)
set(CMAKE_OBJECT_PATH_MAX 256)
