cmake_minimum_required(VERSION 3.22.1)
project(kssplayer C)

set(LIBKSS_DIR ${CMAKE_CURRENT_SOURCE_DIR}/../cpp/libkss)

add_compile_definitions(EXCLUDE_DRIVER_ALL)

file(GLOB LIBKSS_SRC
  ${LIBKSS_DIR}/src/*.c
  ${LIBKSS_DIR}/src/filters/*.c
  ${LIBKSS_DIR}/src/kss/*.c
  ${LIBKSS_DIR}/src/rconv/*.c
  ${LIBKSS_DIR}/src/vm/*.c
  ${LIBKSS_DIR}/modules/emu2149/*.c
  ${LIBKSS_DIR}/modules/emu2212/*.c
  ${LIBKSS_DIR}/modules/emu2413/*.c
  ${LIBKSS_DIR}/modules/emu8950/*.c
  ${LIBKSS_DIR}/modules/emu76489/*.c
)

set(KMZ80_SRC
  ${LIBKSS_DIR}/modules/kmz80/kmdmg.c
  ${LIBKSS_DIR}/modules/kmz80/kmevent.c
  ${LIBKSS_DIR}/modules/kmz80/kmr800.c
  ${LIBKSS_DIR}/modules/kmz80/kmz80.c
  ${LIBKSS_DIR}/modules/kmz80/kmz80c.c
  ${LIBKSS_DIR}/modules/kmz80/kmz80t.c
)

add_library(
  kssplayer
  SHARED
  src/main/cpp/kss_jni.c
  ../cpp/kss_render.c
  ../cpp/kss_play.c
  ${LIBKSS_SRC}
  ${KMZ80_SRC}
)

target_include_directories(
  kssplayer
  PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/../cpp
  ${LIBKSS_DIR}/src
  ${LIBKSS_DIR}/modules
  ${LIBKSS_DIR}/modules/kmz80
)

find_library(log-lib log)
target_link_libraries(kssplayer ${log-lib} m)
