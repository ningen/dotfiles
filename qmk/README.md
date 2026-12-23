# Corne (crkbd/rev1) QMK Userspace

Pro Micro (ATmega32U4) 向けの Corne (`crkbd/rev1`) QMK キーマップ設定です。

## 特徴
- **フル Home Row Mods (GACS)**:
  - 左手: `A=LGUI`, `S=LALT (Meta)`, `D=LCTL`, `F=LSFT`
  - 右手: `J=RSFT`, `K=RCTL`, `L=LALT (Meta)`, `;=RGUI`
- **誤爆防止**: `CHORDAL_HOLD` + `PERMISSIVE_HOLD` + `FLOW_TAP_TERM (150ms)`（親指キーは両手と組めるよう `'*'` 指定）
- **OLED**: 有効 / **RGB LED**: 無効 / **VIA**: 有効

## ビルド方法

```bash
# 初回のみ QMK ファームウェア本体を取得
git clone --depth 1 https://github.com/qmk/qmk_firmware.git ~/.cache/qmk_firmware
git -C ~/.cache/qmk_firmware submodule update --init --depth 1 lib/lufa

# ビルド
nix shell nixpkgs#qmk -c env \
  QMK_HOME="$HOME/.cache/qmk_firmware" \
  QMK_USERSPACE="$PWD/qmk" \
  qmk compile -kb crkbd/rev1 -km ningen
```

## 書き込み方法（左右それぞれ実施）

```bash
nix shell nixpkgs#qmk -c env \
  QMK_HOME="$HOME/.cache/qmk_firmware" \
  QMK_USERSPACE="$PWD/qmk" \
  qmk flash -kb crkbd/rev1 -km ningen
```

1. コマンド実行後、Corne のリセットボタンを 2 回押し（または `Lower + Raise + 左上(Tab)`）でブートローダーに入る
2. 左側・右側それぞれ USB を繋ぎ直して両方に書き込む
