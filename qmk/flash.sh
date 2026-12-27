#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
QMK_HOME="${QMK_HOME:-$HOME/.cache/qmk_firmware}"
QMK_USERSPACE="${QMK_USERSPACE:-$SCRIPT_DIR}"
KEYBOARD="${KEYBOARD:-crkbd/rev1}"
KEYMAP="${KEYMAP:-ningen}"
MCU="${MCU:-atmega32u4}"
HEX="$QMK_USERSPACE/${KEYBOARD//\//_}_${KEYMAP}.hex"

usage() {
  cat <<'EOF'
Usage: qmk/flash.sh [both|left|right|compile] [--no-compile]

Compile and flash Corne (crkbd/rev1) QMK firmware.
Polls /dev/ttyACM* dynamically with avrdude so port renumbering or
retries never hang on a stale device path.

Modes:
  both      Compile and flash LEFT then RIGHT half continuously (default)
  left      Compile and flash LEFT half only
  right     Compile and flash RIGHT half only
  compile   Compile firmware only

Options:
  --no-compile  Skip compilation and flash existing .hex
  -h, --help    Show this help
EOF
}

MODE="both"
DO_COMPILE=1

for arg in "$@"; do
  case "$arg" in
    both|left|right|compile)
      MODE="$arg"
      ;;
    --no-compile)
      DO_COMPILE=0
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $arg" >&2
      usage >&2
      exit 1
      ;;
  esac
done

ensure_qmk_firmware() {
  if [[ ! -d "$QMK_HOME/.git" ]]; then
    echo "Cloning qmk_firmware into $QMK_HOME..."
    mkdir -p "$(dirname "$QMK_HOME")"
    git clone --depth 1 https://github.com/qmk/qmk_firmware.git "$QMK_HOME"
    git -C "$QMK_HOME" submodule update --init --depth 1 lib/lufa
  fi
}

compile_firmware() {
  ensure_qmk_firmware
  nix shell nixpkgs#qmk -c env \
    QMK_HOME="$QMK_HOME" \
    QMK_USERSPACE="$QMK_USERSPACE" \
    qmk compile -kb "$KEYBOARD" -km "$KEYMAP"
}

flash_sides() {
  if [[ ! -f "$HEX" ]]; then
    echo "Firmware not found: $HEX" >&2
    exit 1
  fi

  nix shell nixpkgs#avrdude -c bash -s -- "$HEX" "$MCU" "$@" <<'EOF'
set -eu

HEX="$1"
MCU="$2"
shift 2
sides=("$@")

notify() {
  local msg="$1"
  if command -v notify-send >/dev/null 2>&1; then
    notify-send "QMK Flash" "$msg" || true
  fi
}

flash_one() {
  local label="$1"
  echo "=== Waiting for $label half (reset controller now; Ctrl+C to cancel) ==="
  while true; do
    for dev in /dev/ttyACM*; do
      [[ -e "$dev" ]] || continue
      if [[ -w "$dev" ]]; then
        echo "Found writable $dev -> flashing $label half..."
        if avrdude -p "$MCU" -c avr109 -P "$dev" -U "flash:w:${HEX}"; then
          echo "=== $label half verified! ==="
          return 0
        fi
        echo "avrdude failed on $dev, continuing to wait..." >&2
        sleep 1
      fi
    done
    sleep 0.2
  done
}

total=${#sides[@]}
for (( i = 0; i < total; i++ )); do
  side="${sides[$i]}"
  flash_one "$side"
  if (( i + 1 < total )); then
    next_side="${sides[$((i + 1))]}"
    notify "${side} 完了！USB を ${next_side} に繋ぎ直してリセット 2 回押ししてください"
    while compgen -G "/dev/ttyACM*" >/dev/null; do
      sleep 0.3
    done
    sleep 3
  else
    notify "${side} 完了！USB を左手側に繋ぎ直してください"
  fi
done
EOF
}

if (( DO_COMPILE == 1 )); then
  compile_firmware
fi

case "$MODE" in
  compile)
    ;;
  left)
    flash_sides "LEFT"
    ;;
  right)
    flash_sides "RIGHT"
    ;;
  both)
    flash_sides "LEFT" "RIGHT"
    ;;
esac
