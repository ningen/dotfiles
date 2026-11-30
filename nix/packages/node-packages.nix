{ inputs, pkgs, lib, ... }:
let
  # Pin OpenCode v2 from its official platform-specific npm tarballs so
  # Home Manager gets the latest 2.x release without bumping flake.lock or
  # letting the CLI self-update at runtime.
  opencodeVersion = "2.4.3";
  opencodeTarget =
    if pkgs.stdenv.hostPlatform.system == "aarch64-darwin" then
      {
        packageName = "cli-darwin-arm64";
        hash = "sha512-KFNPhfu4arZQU2wbR0pSfXzzuMuwXHp0WyVnsxAk/RPiVtkDxFbtJFGmBa7+TREyvpCER3on0W/US7eqo4HZEw==";
      }
    else if pkgs.stdenv.hostPlatform.system == "x86_64-linux" then
      {
        packageName = "cli-linux-x64-baseline";
        hash = "sha512-iNfRrRPxHkOIITJkzM9zK3bvp0UtGVWKT45isOKAZdRN4ebNWKv6p68R/MyxfOguHQ+Vgq59VmuA2+EA4sp8LA==";
      }
    else
      throw "opencode is not supported on ${pkgs.stdenv.hostPlatform.system}";

  opencode = pkgs.stdenvNoCC.mkDerivation {
    pname = "opencode";
    version = opencodeVersion;

    src = pkgs.fetchurl {
      url = "https://registry.npmjs.org/@opencode/${opencodeTarget.packageName}/-/${opencodeTarget.packageName}-${opencodeVersion}.tgz";
      hash = opencodeTarget.hash;
    };

    nativeBuildInputs = lib.optionals pkgs.stdenv.hostPlatform.isLinux [ pkgs.patchelf ];

    dontConfigure = true;
    dontBuild = true;
    # autoPatchelfHook/patchelf's normal RPATH fixups break Bun's embedded app.
    # Patch only the ELF interpreter below. Do NOT inject LD_LIBRARY_PATH in the
    # launcher: Bun is essentially static, and a leaked LD_LIBRARY_PATH (pointing
    # at Nix glibc) makes OpenCode's shell tool crash a DIFERENT glibc's /bin and
    # /usr/bin binaries (e.g. ssh, cat, ls) with SIGSEGV.
    dontFixup = true;

    installPhase = ''
      install -Dm755 bin/opencode "$out/libexec/opencode"
      ${lib.optionalString pkgs.stdenv.hostPlatform.isLinux ''
        patchelf --set-interpreter ${pkgs.glibc}/lib/ld-linux-x86-64.so.2 "$out/libexec/opencode"
      ''}
      mkdir -p "$out/bin"
      cat > "$out/bin/opencode" <<EOF
      #!${pkgs.runtimeShell}
      export OPENCODE_DISABLE_AUTOUPDATE=true
      exec "$out/libexec/opencode" "\$@"
      EOF
      chmod 755 "$out/bin/opencode"
      ln -s opencode "$out/bin/opencode2"
    '';

    meta = {
      description = "AI coding agent built for the terminal";
      homepage = "https://opencode.ai";
      license = lib.licenses.mit;
      mainProgram = "opencode";
      platforms = [ "aarch64-darwin" "x86_64-linux" ];
    };
  };

  portless = pkgs.buildNpmPackage rec {
    pname = "portless";
    version = "0.15.5";

    src = pkgs.fetchurl {
      url = "https://registry.npmjs.org/portless/-/portless-${version}.tgz";
      hash = "sha512-zmJu4Q8/fY54oVUT/5NnmF4Ih8wTdCvCf6JCN783dRYl9mXkJBzXSckX2lztGCLIbM70varDjCudAbGKT73XPg==";
    };

    postPatch = ''
      cat > package.json <<'EOF'
      {
        "name": "portless",
        "version": "0.15.5",
        "description": "Replace port numbers with stable, named .localhost URLs. For humans and agents.",
        "type": "module",
        "main": "./dist/index.js",
        "types": "./dist/index.d.ts",
        "exports": {
          ".": {
            "import": "./dist/index.js",
            "types": "./dist/index.d.ts"
          }
        },
        "bin": {
          "portless": "./dist/cli.js"
        },
        "files": [
          "dist"
        ],
        "engines": {
          "node": ">=24"
        },
        "os": [
          "darwin",
          "linux",
          "win32"
        ],
        "keywords": [
          "local",
          "development",
          "proxy",
          "localhost"
        ],
        "author": "Vercel Labs",
        "license": "Apache-2.0",
        "repository": {
          "type": "git",
          "url": "https://github.com/vercel-labs/portless.git"
        },
        "homepage": "https://portless.sh",
        "bugs": {
          "url": "https://github.com/vercel-labs/portless/issues"
        }
      }
      EOF

      cat > package-lock.json <<'EOF'
      {
        "name": "portless",
        "version": "0.15.5",
        "lockfileVersion": 3,
        "requires": true,
        "packages": {
          "": {
            "name": "portless",
            "version": "0.15.5",
            "license": "Apache-2.0",
            "bin": {
              "portless": "./dist/cli.js"
            },
            "engines": {
              "node": ">=24"
            },
            "os": [
              "darwin",
              "linux",
              "win32"
            ]
          }
        }
      }
      EOF
    '';

    npmDepsHash = "sha256-NhuqCS86DhwOi+MLdW2JhtLR2eaObPBbGHKi52nW4TY=";
    forceEmptyCache = true;
    dontNpmBuild = true;
    postConfigure = ''
      mkdir -p node_modules
    '';
    preInstall = ''
      mkdir -p node_modules
    '';

    meta = {
      description = "Replace port numbers with stable, named .localhost URLs";
      homepage = "https://portless.sh";
      license = pkgs.lib.licenses.asl20;
      mainProgram = "portless";
      platforms = pkgs.lib.platforms.unix;
    };
  };

  pencli = pkgs.buildNpmPackage rec {
    pname = "pencli";
    version = "0.3.3";

    src = pkgs.fetchurl {
      url = "https://registry.npmjs.org/@pen.dev/cli/-/cli-${version}.tgz";
      hash = "sha512-/JT7Ir3KelG0G5V7lfvpciWTTOa205IfqS/iMVT8XhbGc25Llo1D1nAooEffh9gMgVdOD9oWKPDeIGnYhHcAtQ==";
    };

    dontNpmBuild = true;
    npmDepsHash = "sha256-h/Ru2VirjXfF5cXuafRA5VRGJLJWNi/PBVSJUrlnFFQ=";
    postPatch = ''
      cp ${./locks/pencli/package-lock.json} package-lock.json
    '';

    meta = {
      description = "CLI tool for running the pen.dev AI agent manipulating .pen design files";
      homepage = "https://pen.dev";
      mainProgram = "pen";
      platforms = pkgs.lib.platforms.unix;
    };
  };

  cf = pkgs.buildNpmPackage rec {
    pname = "cf";
    version = "1.0.0-rc.6";
    nodejs = pkgs.nodejs_22;

    src = pkgs.fetchurl {
      url = "https://registry.npmjs.org/cf/-/cf-${version}.tgz";
      hash = "sha512-w/L+DmEPrcOVJ9TrqtVJiZ2htnx+/fctGlDMrUZhuuEJSxayfc9QuEk2k3yaeXHPZIF5srovQLFxwB3YfVuwig==";
    };

    dontNpmBuild = true;
    npmDepsHash = "sha256-MmdpAb5HrAfh8wlXvaYzAICp7bTKc1drK4RLpP+NtyA=";

    nativeBuildInputs =
      [ pkgs.makeWrapper ]
      ++ lib.optionals pkgs.stdenv.hostPlatform.isLinux [
        pkgs.autoPatchelfHook
        # Older patchelf corrupts libvips's .init section when extending its RPATH.
        # https://github.com/NixOS/patchelf/issues/639
        pkgs.patchelfUnstable
      ];

    # The npm distribution includes native workerd and sharp/libvips binaries.
    buildInputs = lib.optionals pkgs.stdenv.hostPlatform.isLinux [
      pkgs.stdenv.cc.cc.lib
    ];

    postPatch = ''
      ${pkgs.jq}/bin/jq 'del(.devDependencies)' package.json > package.json.tmp
      mv package.json.tmp package.json
      cp ${./locks/cf/package-lock.json} package-lock.json
    '';

    postInstall = ''
      for workerdBin in "$out"/lib/node_modules/cf/node_modules/@cloudflare/workerd-*/bin/workerd; do
        if [ -f "$workerdBin" ]; then
          ln -sfr "$workerdBin" "$out/lib/node_modules/cf/node_modules/workerd/bin/workerd"
        fi
      done
      rm -f "$out/bin/cf" "$out/bin/cloudflare"
      makeWrapper ${lib.getExe pkgs.nodejs_22} "$out/bin/cf" \
        --inherit-argv0 \
        --add-flags "$out/lib/node_modules/cf/bin/cf" \
        --prefix PATH : ${lib.makeBinPath [ pkgs.nodejs_22 ]} \
        --set-default SSL_CERT_FILE "${pkgs.cacert}/etc/ssl/certs/ca-bundle.crt"
      ln -s cf "$out/bin/cloudflare"
    '';

    meta = {
      description = "Command-line interface for the Cloudflare API and Workers";
      homepage = "https://developers.cloudflare.com/cf";
      license = with lib.licenses; [
        mit
        asl20
      ];
      mainProgram = "cf";
      platforms = [
        "aarch64-darwin"
        "x86_64-linux"
      ];
    };
  };

  hunk = inputs.hunk.packages.${pkgs.stdenv.hostPlatform.system}.default;
in
{
  home.packages = [
    opencode
    cf
    portless
    pencli
    hunk
  ];
}
