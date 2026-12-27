# Corne (crkbd/rev1) QMK Userspace

Pro Micro (ATmega32U4) 向けの Corne (`crkbd/rev1`) QMK キーマップ設定です。

## 特徴
- **通常 QWERTY 配列**: Home Row Mods 無効（外側モディファイア + 右親指 `LCTL_T(KC_ENT)`）
- **Tap-Hold 調整**: `PERMISSIVE_HOLD` + `TAPPING_TERM (200ms)` + `QUICK_TAP_TERM (120ms)`
- **OLED**: 有効 / **RGB LED**: 無効 / **VIA**: 有効

## ビルド・書き込み方法

`qmk/flash.sh` を使うと、ファームウェアのビルドと左右連続書き込みをまとめて実行できます（`avrdude` で `/dev/ttyACM*` を動的に監視するため、デバイス番号ズレによるハングを回避できます）。

```bash
# ビルド → 左手 → 右手の順に連続書き込み（デフォルト）
./qmk/flash.sh

# ビルドのみ / 片手のみ / ビルド省略して書き込み
./qmk/flash.sh compile
./qmk/flash.sh left
./qmk/flash.sh right
./qmk/flash.sh both --no-compile
```

1. コマンド実行後、左手のリセットボタンを 2 回押し（または `Lower + Raise + 左上(Tab)`）でブートローダーに入る
2. 左手の書き込み完了後（デスクトップ通知あり）、USB を右手に繋ぎ直してリセットボタンを 2 回押し
3. `VIA_ENABLE = yes` のため、書き込み後も古いキーマップが残る場合は `Lower + Raise + Q`（`EE_CLR`）で EEPROM をクリアする

### 手動コマンド（参考）

```bash
# 初回のみ QMK ファームウェア本体を取得（flash.sh は自動で実施）
git clone --depth 1 https://github.com/qmk/qmk_firmware.git ~/.cache/qmk_firmware
git -C ~/.cache/qmk_firmware submodule update --init --depth 1 lib/lufa

# ビルド
nix shell nixpkgs#qmk -c env \
  QMK_HOME="$HOME/.cache/qmk_firmware" \
  QMK_USERSPACE="$PWD/qmk" \
  qmk compile -kb crkbd/rev1 -km ningen
```
