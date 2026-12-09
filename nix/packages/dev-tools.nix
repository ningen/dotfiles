{ pkgs, lib, ... }:
let
  antigravity-cli = pkgs.antigravity-cli.overrideAttrs (_: {
    version = "1.5.27";
    src = pkgs.fetchurl (
      if pkgs.stdenv.hostPlatform.system == "x86_64-linux" then
        {
          url = "https://storage.googleapis.com/antigravity-public/antigravity-cli/1.5.27-6126849739325440/linux-x64/cli_linux_x64.tar.gz";
          hash = "sha512-EOS2gcOI4CDVbyXgfBg41d7iojpXss02vDVMAqWNIStsvDsLfnE8is1pesHnQxervWCu67Y1GuIcOhWMfs74vg==";
        }
      else if pkgs.stdenv.hostPlatform.system == "aarch64-linux" then
        {
          url = "https://storage.googleapis.com/antigravity-public/antigravity-cli/1.5.27-6126849739325440/linux-arm/cli_linux_arm64.tar.gz";
          hash = "sha512-o/0MCEQSLpxJRx3KlwZKNHZykSQ0ZkZb6HreCiWMLz82sgaz0LPE0oFGSoVB9W+GdcF5lSuyWLddAYuV5NK/Iw==";
        }
      else if pkgs.stdenv.hostPlatform.system == "aarch64-darwin" then
        {
          url = "https://storage.googleapis.com/antigravity-public/antigravity-cli/1.5.27-6126849739325440/darwin-arm/cli_mac_arm64.tar.gz";
          hash = "sha512-Oms7UMJ9KXdDlRiBi/7bGPdt9ySL57Cp/oz9wv1w4f3XYb4f/wjvWDEfm5BISugM8WnQCkkl7L3YMHh1Qjsf8g==";
        }
      else
        throw "antigravity-cli is not supported on ${pkgs.stdenv.hostPlatform.system}"
    );
  });
in
{
  home.packages =
    with pkgs;
    [
      git
      neovim
      zsh
      volta
      uv
      python3
      direnv
      go
      gcc
      gnumake
      gh
      lazygit
      tmux
      awscli2
      bitwarden-cli
      jq
      ripgrep
      ghq
      fzf
      fd
      pnpm
      nodejs_24
      bun
      gopls
      gotools
      gofumpt
      golangci-lint
      devenv
      claude-code
      nixd
      yazi
      helix
      rustup
      codex
      tree-sitter
      pandoc
      sbcl
      herdr
      nh
      google-cloud-sdk
      antigravity-cli
    ]
    ++ lib.optionals pkgs.stdenv.isLinux [
      # Codex CLI Linux sandbox dependency
      bubblewrap
    ];
}
