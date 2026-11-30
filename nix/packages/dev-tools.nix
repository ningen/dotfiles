{ pkgs, lib, ... }:
let
  antigravity-cli = pkgs.antigravity-cli.overrideAttrs (_: {
    version = "1.5.20";
    src = pkgs.fetchurl (
      if pkgs.stdenv.hostPlatform.system == "x86_64-linux" then
        {
          url = "https://storage.googleapis.com/antigravity-public/antigravity-cli/1.5.20-6722198040346624/linux-x64/cli_linux_x64.tar.gz";
          hash = "sha512-GPPp/eKqYFdisbCVCRX6ZnXsGcL7wgcRnvILHo/wL/aoXlx7kOPbRABBJ9wyvQtdpxcoRiTTObfFWaFDow8vTA==";
        }
      else if pkgs.stdenv.hostPlatform.system == "aarch64-linux" then
        {
          url = "https://storage.googleapis.com/antigravity-public/antigravity-cli/1.5.20-6722198040346624/linux-arm/cli_linux_arm64.tar.gz";
          hash = "sha512-A7Hq02IXq1frEKt93rKVcTPaEgEbi1eXhkGaNcUalHV6ZiQK8svQ5t4gopAg+chEfUa6+OgSMw8/NR4kfzdV3w==";
        }
      else if pkgs.stdenv.hostPlatform.system == "aarch64-darwin" then
        {
          url = "https://storage.googleapis.com/antigravity-public/antigravity-cli/1.5.20-6722198040346624/darwin-arm/cli_mac_arm64.tar.gz";
          hash = "sha512-BuhqbPbXojuBIoZ1YDvXVQvbXUkdePsBEA2tiICwfodDXED2Njmb80N6s3dxLV018YAEHHMkuKHEhgQo5gd5wA==";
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
      opencode
      antigravity-cli
    ]
    ++ lib.optionals pkgs.stdenv.isLinux [
      # Codex CLI Linux sandbox dependency
      bubblewrap
    ];
}
