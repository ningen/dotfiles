{
  config,
  lib,
  pkgs,
  ...
}:
let
  # SDDM のセッション一覧から uwsm 版を隠し、素の Hyprland だけにする
  plainHyprlandSession =
    (pkgs.runCommand "hyprland-session" { } ''
      mkdir -p $out/share/wayland-sessions
      ln -s ${config.programs.hyprland.package}/share/wayland-sessions/hyprland.desktop \
        $out/share/wayland-sessions/hyprland.desktop
    '')
    // {
      providedSessions = [ "hyprland" ];
    };

  orcaSrc = pkgs.fetchurl {
    url = "https://github.com/stablyai/orca/releases/download/v1.4.284/orca-linux.AppImage";
    hash = "sha256-e0TtbawTKoN4SRVmOP2pJtt0uU6gFL2kaATHsYGDmiA=";
  };

  orcaContents = pkgs.appimageTools.extract {
    pname = "orca";
    version = "1.4.284";
    src = orcaSrc;
  };

  orca = pkgs.appimageTools.wrapAppImage {
    pname = "orca";
    version = "1.4.284";
    src = orcaContents;
    extraPkgs = p: [ p.libsecret ];
    extraInstallCommands = ''
      install -Dm644 ${orcaContents}/orca-ide.desktop $out/share/applications/orca-ide.desktop
      install -Dm644 ${orcaContents}/orca-ide.png $out/share/icons/hicolor/512x512/apps/orca-ide.png
      substituteInPlace $out/share/applications/orca-ide.desktop \
        --replace-fail "Exec=AppRun" "Exec=orca"
    '';
    meta = {
      description = "Agent development environment for running coding agents in parallel";
      homepage = "https://orca.dev";
      license = lib.licenses.mit;
      platforms = [ "x86_64-linux" ];
      mainProgram = "orca";
    };
  };

  dotfiles-switch = pkgs.writeShellScriptBin "dotfiles-switch" ''
    set -euo pipefail
    export PATH="/run/wrappers/bin:/run/current-system/sw/bin:${
      lib.makeBinPath [
        pkgs.nh
        pkgs.git
      ]
    }"
    tmp_home="$(mktemp -d)"
    trap 'rm -rf "$tmp_home"' EXIT
    mkdir -p "$tmp_home/.config/git" /root/.cache
    cat > "$tmp_home/.gitconfig" <<'EOF'
    [safe]
    	directory = /home/ningen/ghq/github.com/ningen/dotfiles
    EOF
    cp "$tmp_home/.gitconfig" "$tmp_home/.config/git/config"
    export HOME="$tmp_home"
    export XDG_CONFIG_HOME="$tmp_home/.config"
    export XDG_CACHE_HOME="/root/.cache"
    export GIT_CONFIG_GLOBAL="$tmp_home/.gitconfig"
    ${pkgs.nh}/bin/nh os switch /home/ningen/ghq/github.com/ningen/dotfiles -d always --no-nom --bypass-root-check --elevation-strategy none
  '';
in
{
  # --- Nix ---
  nix.settings = {
    experimental-features = [
      "nix-command"
      "flakes"
    ];
    trusted-users = [
      "root"
      "ningen"
    ];
  };
  nix.gc = {
    automatic = true;
    dates = "weekly";
    options = "--delete-older-than 14d";
  };
  nix.optimise.automatic = true;
  nixpkgs.config.allowUnfree = true;

  # --- Boot ---
  boot.loader.systemd-boot.enable = lib.mkForce false;
  boot.loader.efi.canTouchEfiVariables = true;
  boot.lanzaboote = {
    enable = true;
    pkiBundle = "/var/lib/sbctl";
    configurationLimit = 5;
  };

  # --- Locale ---
  time.timeZone = "Asia/Tokyo";
  i18n.defaultLocale = "ja_JP.UTF-8";
  console.keyMap = "us";

  # --- Networking ---
  networking.hostName = "ningen-desktop";
  networking.networkmanager.enable = true;
  services.tailscale = {
    enable = true;
    openFirewall = true;
    useRoutingFeatures = "both";
    extraSetFlags = [
      "--operator=ningen"
      "--ssh"
    ];
  };
  networking.firewall.trustedInterfaces = [ "tailscale0" ];

  # --- Graphics: RTX 3060 Ti (i5-12400F has no iGPU) ---
  hardware.graphics = {
    enable = true;
    enable32Bit = true; # Steam / Proton
  };
  services.xserver.videoDrivers = [ "nvidia" ];
  hardware.nvidia = {
    modesetting.enable = true;
    open = true;
    package = config.boot.kernelPackages.nvidiaPackages.stable;
  };
  boot.kernelParams = [ "nvidia-drm.modeset=1" ];

  environment.sessionVariables = {
    NIXOS_OZONE_WL = "1";
    ELECTRON_OZONE_PLATFORM_HINT = "auto";
    LIBVA_DRIVER_NAME = "nvidia";
    GBM_BACKEND = "nvidia-drm";
    __GLX_VENDOR_LIBRARY_NAME = "nvidia";
    NVD_BACKEND = "direct";
  };

  # --- Desktop ---
  programs.dconf.enable = true;
  services.xserver.enable = true;
  services.displayManager.sddm = {
    enable = true;
    wayland.enable = true;
    theme = "${pkgs.sddm-astronaut}/share/sddm/themes/sddm-astronaut-theme";
    extraPackages = [ pkgs.sddm-astronaut ];
  };
  services.displayManager.defaultSession = "hyprland";
  services.displayManager.sessionPackages = pkgs.lib.mkForce [ plainHyprlandSession ];
  programs.hyprland = {
    enable = true;
    xwayland.enable = true;
    withUWSM = true;
  };
  xdg.portal.enable = true;

  # --- AirPlay receiver (UxPlay) for iPhone screen mirroring ---
  services.avahi = {
    enable = true;
    nssmdns4 = true;
    openFirewall = true;
    publish = {
      enable = true;
      userServices = true;
    };
  };
  networking.firewall.allowedTCPPorts = [
    7000
    7001
    7100
  ];
  networking.firewall.allowedUDPPorts = [
    6000
    6001
    7011
  ];

  services.pipewire = {
    enable = true;
    alsa.enable = true;
    pulse.enable = true;
  };
  security.rtkit.enable = true;

  # --- Japanese input (fcitx5 + Mozc) ---
  i18n.inputMethod = {
    enable = true;
    type = "fcitx5";
    fcitx5 = {
      waylandFrontend = true;
      addons = [ pkgs.fcitx5-mozc ];
      settings.inputMethod = {
        "Groups/0" = {
          Name = "Default";
          "Default Layout" = "us";
          DefaultIM = "keyboard-us";
        };
        "Groups/0/Items/0" = {
          Name = "keyboard-us";
          Layout = "";
        };
        "Groups/0/Items/1" = {
          Name = "mozc";
          Layout = "";
        };
        "GroupOrder" = {
          "0" = "Default";
        };
      };
    };
  };

  # --- Keyboard (Corne / QMK / Remap WebHID) ---
  hardware.keyboard.qmk.enable = true;
  services.udev.extraRules = ''
    KERNEL=="hidraw*", SUBSYSTEM=="hidraw", ATTRS{idVendor}=="4653", ATTRS{idProduct}=="0001", MODE="0660", GROUP="input", TAG+="uaccess"
  '';

  # --- Screen Recording ---
  programs.gpu-screen-recorder = {
    enable = true;
    gtk.enable = true;
  };

  # --- Gaming ---
  programs.steam.enable = true;
  programs.steam.gamescopeSession.enable = true;
  programs.gamemode.enable = true;

  # --- Memory ---
  zramSwap.enable = true;

  # --- Fonts ---
  fonts.packages = with pkgs; [
    nerd-fonts.jetbrains-mono
    udev-gothic-nf
    noto-fonts-cjk-sans
    noto-fonts-cjk-serif
    noto-fonts-color-emoji
  ];

  # --- User ---
  users.users.ningen = {
    isNormalUser = true;
    extraGroups = [
      "wheel"
      "networkmanager"
      "video"
      "audio"
      "input"
    ];
    shell = pkgs.zsh;
    initialPassword = "changeme";
  };
  programs.zsh.enable = true;

  environment.systemPackages = with pkgs; [
    git
    vim
    wget
    curl
    sbctl
    kitty
    wezterm
    quickshell
    hyprlock
    qt6Packages.fcitx5-configtool
    wl-clipboard
    cliphist
    grimblast
    hyprpicker
    libnotify
    discord
    slack
    google-chrome
    bitwarden-desktop
    emacs-pgtk
    uxplay
    mangohud
    goverlay
    nvtopPackages.nvidia
    orca
    dotfiles-switch
  ];

  systemd.services.dotfiles-switch = {
    description = "Switch NixOS configuration from /home/ningen/ghq/github.com/ningen/dotfiles";
    restartIfChanged = false;
    stopIfChanged = false;
    serviceConfig = {
      Type = "oneshot";
      ExecStart = "${dotfiles-switch}/bin/dotfiles-switch";
    };
  };

  security.polkit.enable = true;
  security.polkit.extraConfig = ''
    polkit.addRule(function(action, subject) {
      if (action.id == "org.freedesktop.systemd1.manage-units" && subject.user == "ningen") {
        var unit = action.lookup("unit");
        var verb = action.lookup("verb");
        if (unit == "tailscaled.service" && (verb == "restart" || verb == "start" || verb == "stop")) {
          return polkit.Result.YES;
        }
        if (unit == "dotfiles-switch.service" && verb == "start") {
          return polkit.Result.YES;
        }
      }
    });
  '';

  security.sudo.extraRules = lib.mkAfter [
    {
      users = [ "ningen" ];
      commands = [
        {
          command = ''/run/current-system/sw/bin/dotfiles-switch ""'';
          options = [ "NOPASSWD" ];
        }
        {
          command = "/run/current-system/sw/bin/systemctl restart tailscaled";
          options = [ "NOPASSWD" ];
        }
        {
          command = "/run/current-system/sw/bin/systemctl restart tailscaled.service";
          options = [ "NOPASSWD" ];
        }
      ];
    }
  ];

  # --- Keyring (Secret Service for Electron / Orca OAuth credentials) ---
  services.gnome.gnome-keyring.enable = true;
  security.pam.services.sddm.enableGnomeKeyring = true;
  security.pam.services.login.enableGnomeKeyring = true;
  security.pam.services.hyprlock.enableGnomeKeyring = true;

  system.stateVersion = "26.05";
}
