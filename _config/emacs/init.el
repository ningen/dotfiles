;; -*- lexical-binding: t; -*-

(defun my/os ()
  "Return the current operating environment as a symbol."
  (cond
   ((eq system-type 'darwin) 'macos)
   ((eq system-type 'gnu/linux) 'linux)
   (t 'unknown)))

;; バックアップ・自動保存ファイルを無効化
(setq make-backup-files nil)
(setq auto-save-default nil)

;; ドキュメント作業・外部ツール（Claude / agy 等）併用向けの標準機能
(delete-selection-mode 1)
(setq global-auto-revert-non-file-buffers t)
(global-auto-revert-mode 1)
(setq recentf-max-saved-items 100)
(recentf-mode 1)
(savehist-mode 1)
(save-place-mode 1)
(repeat-mode 1)

(require 'server)
(when (and (not noninteractive)
           (not (server-running-p)))
  (server-start))

;; 基本は行番号を表示（執筆モードでは hook で非表示にする）
(global-display-line-numbers-mode 1)

;; フォント設定（Linux は UDEV Gothic 35NF 優先、未導入環境向けフォールバック付き）
(defun my/first-available-font (candidates)
  "Return the first installed font family name from CANDIDATES, or nil."
  (when (display-graphic-p)
    (catch 'found
      (dolist (font candidates)
        (when (find-font (font-spec :family font))
          (throw 'found font))))))

(defun my/setup-fonts (&optional _frame)
  "Configure default and fallback fonts for the current platform."
  (let ((base-font
         (or (my/first-available-font
              (if (eq (my/os) 'linux)
                  '("UDEV Gothic 35NF" "JetBrainsMono Nerd Font Mono" "Noto Sans Mono CJK JP")
                '("UDEV Gothic 35NF" "JetBrainsMono Nerd Font Mono" "Menlo")))
             "JetBrainsMono Nerd Font Mono")))
    (set-face-attribute 'default nil :family base-font :height 110)
    (when (eq (my/os) 'linux)
      (unless (string-prefix-p "UDEV Gothic" base-font)
        (dolist (charset '(japanese-jisx0208 katakana-jisx0201 han))
          (set-fontset-font t charset (font-spec :family "Noto Sans CJK JP"))))
      (when (my/first-available-font '("Noto Color Emoji"))
        (set-fontset-font t 'emoji (font-spec :family "Noto Color Emoji"))))))

(my/setup-fonts)
(add-hook 'after-make-frame-functions #'my/setup-fonts)

;; フレーム・UI の基本整理
(menu-bar-mode -1)
(when (fboundp 'tool-bar-mode)
  (tool-bar-mode -1))
(when (fboundp 'scroll-bar-mode)
  (scroll-bar-mode -1))
(when (fboundp 'fringe-mode)
  (fringe-mode '(4 . 4)))
(setq-default line-spacing 0.1)
(add-to-list 'default-frame-alist '(internal-border-width . 18))
(add-to-list 'default-frame-alist '(width . 120))
(add-to-list 'default-frame-alist '(height . 40))

;; パッケージ管理 (package.el + leaf)
(eval-and-compile
  (customize-set-variable
   'package-archives '(("melpa" . "https://melpa.org/packages/")
                       ("gnu" . "https://elpa.gnu.org/packages/")))
  (package-initialize)
  (unless (package-installed-p 'leaf)
    (package-refresh-contents)
    (package-install 'leaf))
  (leaf leaf-keywords
    :ensure t
    :init
    (leaf blackout :ensure t)
    :config
    (leaf-keywords-init)))

;; シェル環境変数引き継ぎ（軽量化のためログインシェルで PATH のみ取得）
(leaf exec-path-from-shell
  :doc "Import shell environment variables into Emacs"
  :ensure t
  :custom
  ((exec-path-from-shell-arguments . '("-l"))
   (exec-path-from-shell-variables . '("PATH" "MANPATH")))
  :config
  (when (or (daemonp) (eq (my/os) 'macos))
    (exec-path-from-shell-initialize)))

;; キーバインド補助
(leaf which-key
  :doc "Display available keybindings"
  :custom
  ((which-key-idle-delay . 0.4))
  :global-minor-mode t
  :config
  (which-key-add-key-based-replacements
    "C-c n" "nngn.dev"
    "M-g" "goto"
    "M-s" "search"))

;; テーマ（kurasu 調「生成りノート」・ライト・ゴシック統一）
(leaf catppuccin-theme
  :ensure t
  :init
  (setq catppuccin-flavor 'latte)
  :config
  (load-theme 'catppuccin t)
  (set-face-attribute 'default nil :background "#F9F8F5" :foreground "#242320")
  (set-face-attribute 'fringe nil :background "#F9F8F5")
  (set-face-attribute 'mode-line nil :background "#F1EFE9" :foreground "#242320" :box nil)
  (set-face-attribute 'mode-line-inactive nil :background "#F1EFE9" :foreground "#8E8A80" :box nil))

;; 静かなモードライン
(leaf mood-line
  :doc "Minimal mode-line"
  :ensure t
  :config
  (mood-line-mode 1)
  (when (facep 'mood-line-unimportant)
    (set-face-attribute 'mood-line-unimportant nil :foreground "#8E8A80")))

;; ミニバッファ補完 UI
(leaf vertico
  :doc "Vertical interactive completion UI"
  :ensure t
  :init
  (vertico-mode 1))

(leaf orderless
  :doc "Orderless completion style"
  :ensure t
  :custom
  ((completion-styles . '(orderless basic))
   (completion-category-defaults . nil)))

(leaf marginalia
  :doc "Show keybindings and descriptions in minibuffer completions"
  :ensure t
  :init
  (marginalia-mode 1))

(leaf consult
  :doc "Search, outline jump, and buffer/recent-file switching"
  :ensure t
  :bind (("C-s"   . consult-line)
         ("C-x b" . consult-buffer)
         ("C-c f" . consult-recent-file)
         ("M-g o" . consult-outline)
         ("M-s r" . consult-ripgrep)
         ("M-y"   . consult-yank-pop)))

;; Git (Magit)
(leaf magit
  :doc "Git porcelain inside Emacs"
  :ensure t
  :bind (("C-x g" . magit-status))
  :custom
  ((magit-save-repository-buffers . 'dontask)))

;; 執筆モード共通レイアウト
(leaf visual-fill-column
  :doc "Center document view"
  :ensure t
  :custom
  ((visual-fill-column-center-text . t)
   (visual-fill-column-width . 80)))

(defun my/writing-mode-setup ()
  "Apply quiet, centered prose settings for Markdown and Org buffers."
  (display-line-numbers-mode -1)
  (visual-line-mode 1)
  (visual-fill-column-mode 1)
  (setq-local line-spacing 0.25))

;; Markdown (GFM)
(leaf markdown-mode
  :doc "Major mode for editing Markdown files"
  :ensure t
  :mode (("\\.md\\'" . gfm-mode)
         ("\\.markdown\\'" . gfm-mode))
  :hook ((markdown-mode-hook . my/writing-mode-setup)
         (gfm-mode-hook . my/writing-mode-setup))
  :custom
  ((markdown-command . "pandoc")
   (markdown-fontify-code-blocks-natively . t)
   (markdown-hide-markup . t)
   (markdown-hide-urls . t)
   (markdown-max-image-size . '(800 . 600)))
  :config
  (set-face-attribute 'markdown-header-face-1 nil :height 1.35 :weight 'bold :foreground "#3D5A45")
  (set-face-attribute 'markdown-header-face-2 nil :height 1.20 :weight 'bold :foreground "#4B6580")
  (set-face-attribute 'markdown-header-face-3 nil :height 1.10 :weight 'bold :foreground "#242320")
  (set-face-attribute 'markdown-header-face-4 nil :height 1.00 :weight 'bold :foreground "#242320")
  (set-face-attribute 'markdown-code-face nil :background "#F1EFE9" :extend t)
  (set-face-attribute 'markdown-pre-face nil :background "#F1EFE9" :extend t)
  (set-face-attribute 'markdown-inline-code-face nil :background "#F1EFE9" :foreground "#3D5A45")
  (set-face-attribute 'markdown-blockquote-face nil :foreground "#66635B" :slant 'normal :background "#F1EFE9")
  (set-face-attribute 'markdown-metadata-key-face nil :foreground "#8E8A80")
  (set-face-attribute 'markdown-metadata-value-face nil :foreground "#66635B")
  (set-face-attribute 'markdown-markup-face nil :foreground "#8E8A80")
  (set-face-attribute 'markdown-list-face nil :foreground "#3D5A45"))

;; Org-mode
(setq org-capture-templates
      '(("m" "Memo" entry
         (file+headline "~/org/capture.org" "Inbox")
         "* Memo %? \n")
        ("w" "Web link" entry
         (file+headline "~/org/links.org" "Links")
         "* %:description\n%:link\n%:initial\n")))

(leaf org
  :bind (("C-c c" . org-capture)
         ("C-c a" . org-agenda))
  :custom
  ((org-directory . "~/org")
   (org-default-notes-file . "~/org/capture.org")
   (org-agenda-files . '("~/org/"))
   (org-startup-with-inline-images . t)
   (org-todo-keywords . '((sequence "TODO(t)" "IN-PROGRESS(i)" "|" "DONE(d)" "CANCELLED(c)")))
   (org-log-done . 'time)
   (org-startup-indented . t)
   (org-fontify-todo-headline . t)
   (org-fontify-done-headline . t)
   (org-hide-leading-stars . t)
   (org-hide-emphasis-markers . t)
   (org-pretty-entities . t)
   (org-ellipsis . " …")
   (org-src-fontify-natively . t))
  :config
  (require 'org-protocol)
  (unless (file-exists-p org-directory)
    (make-directory org-directory t))
  (unless (file-exists-p org-default-notes-file)
    (write-region "* Inbox\n" nil org-default-notes-file))
  (set-face-attribute 'org-document-title nil :height 1.25 :weight 'bold :foreground "#3D5A45")
  (set-face-attribute 'org-document-info-keyword nil :foreground "#8E8A80")
  (set-face-attribute 'org-level-1 nil :height 1.35 :weight 'bold :foreground "#3D5A45")
  (set-face-attribute 'org-level-2 nil :height 1.20 :weight 'bold :foreground "#4B6580")
  (set-face-attribute 'org-level-3 nil :height 1.10 :weight 'bold :foreground "#242320")
  (set-face-attribute 'org-level-4 nil :height 1.00 :weight 'bold :foreground "#242320")
  (set-face-attribute 'org-block nil :background "#F1EFE9" :extend t)
  (set-face-attribute 'org-block-begin-line nil :background "#F1EFE9" :foreground "#8E8A80" :extend t)
  (set-face-attribute 'org-block-end-line nil :background "#F1EFE9" :foreground "#8E8A80" :extend t)
  (set-face-attribute 'org-quote nil :foreground "#66635B" :slant 'normal :background "#F1EFE9" :extend t)
  (set-face-attribute 'org-verbatim nil :background "#F1EFE9" :foreground "#3D5A45")
  (set-face-attribute 'org-code nil :background "#F1EFE9" :foreground "#3D5A45")
  (set-face-attribute 'org-hide nil :foreground "#F9F8F5" :background "#F9F8F5")
  :hook
  ((org-mode-hook . org-indent-mode)
   (org-mode-hook . my/writing-mode-setup)))

(leaf org-download
  :doc "Drag and drop image support for Org"
  :ensure t
  :custom
  ((org-download-timestamp . "%Y%m%d_%H%M%S_"))
  :hook
  (org-mode-hook
   . (lambda ()
       (when buffer-file-name
         (setq-local org-download-image-dir
                     (expand-file-name "images/"
                                       (file-name-directory buffer-file-name)))))))

(leaf org-modern
  :doc "Modern Org visual styling"
  :ensure t
  :custom
  ((org-modern-star . 'replace)
   (org-modern-replace-stars . '("•" "◦" "▪" "▫"))
   (org-modern-list . '((?- . "•") (?+ . "◦")))
   (org-modern-table . t)
   (org-modern-tag . t)
   (org-auto-align-tags . nil)
   (org-tags-column . 0)
   (org-catch-invisible-edits . 'show-and-error)
   (org-special-ctrl-a/e . t)
   (org-insert-heading-respect-content . t)
   (org-agenda-tags-column . 0))
  :config
  (set-face-attribute 'org-modern-symbol nil :foreground "#3D5A45")
  (when (facep 'org-modern-progress-complete)
    (set-face-attribute 'org-modern-progress-complete nil :background "#3D5A45" :foreground "#F9F8F5"))
  (when (facep 'org-modern-progress-incomplete)
    (set-face-attribute 'org-modern-progress-incomplete nil :background "#EAE6DD" :foreground "#242320"))
  :hook
  (org-mode-hook . org-modern-mode))

;; nngn.dev 執筆ヘルパー
(defvar my/nngn-dev-dir (expand-file-name "~/ghq/github.com/ningen/nngn.dev")
  "Local checkout directory of nngn.dev.")

(defun my/nngn-new-post (slug title)
  "Create and open a new nngn.dev blog post with SLUG and TITLE."
  (interactive "sSlug: \nsTitle: ")
  (let* ((dir (expand-file-name "src/content/blog" my/nngn-dev-dir))
         (file (expand-file-name (format "%s.md" slug) dir)))
    (make-directory dir t)
    (find-file file)
    (when (= (buffer-size) 0)
      (insert (format "---\ntitle: %S\ndescription: \"\"\ndate: %s\n---\n\n"
                      title
                      (format-time-string "%Y-%m-%d"))))))

(defun my/nngn-new-diary (title)
  "Create and open a timestamped nngn.dev diary entry with optional TITLE."
  (interactive "sTitle (optional): ")
  (let* ((dir (expand-file-name "src/content/diary" my/nngn-dev-dir))
         (stamp (format-time-string "%Y-%m-%d-%H%M"))
         (file (expand-file-name (format "%s.md" stamp) dir)))
    (make-directory dir t)
    (find-file file)
    (when (= (buffer-size) 0)
      (insert "---\n")
      (unless (string-empty-p (string-trim title))
        (insert (format "title: %S\n" (string-trim title))))
      (insert (format "date: %s\n---\n\n" (format-time-string "%Y-%m-%d"))))))

(defun my/nngn-magit ()
  "Open Magit status for nngn.dev."
  (interactive)
  (magit-status my/nngn-dev-dir))

(global-set-key (kbd "C-c n p") #'my/nngn-new-post)
(global-set-key (kbd "C-c n d") #'my/nngn-new-diary)
(global-set-key (kbd "C-c n g") #'my/nngn-magit)

;; ドキュメント操作クイックリファレンス（C-c ? で開き、q で閉じる）
(defun my/doc-cheatsheet ()
  "Show a concise Emacs cheatsheet tailored for document workflows."
  (interactive)
  (with-help-window "*Doc Cheatsheet*"
    (princ (concat
            "=== Emacs ドキュメント操作 チートシート (q で閉じる) ===\n\n"
            "[困ったとき・探索]\n"
            "  C-g         中断・キャンセル (Vim の <Esc>)\n"
            "  M-x         コマンド名で検索して実行 (キーも右に表示)\n"
            "  C-h m       今のモードのキー一覧 (Markdown / Org / Magit)\n"
            "  C-h k       押したキーの機能を確認\n"
            "  C-c ?       このチートシートを開く\n\n"
            "[ファイル・バッファ・ウィンドウ]\n"
            "  C-x C-f     ファイルを開く / 新規作成\n"
            "  C-x C-s     保存\n"
            "  C-x b       バッファ / 最近開いたファイル切替 (consult-buffer)\n"
            "  C-c f       最近開いたファイル一覧 (consult-recent-file)\n"
            "  C-x k       バッファを閉じる\n"
            "  C-x 1/2/3   ウィンドウを 1つ / 上下分割 / 左右分割\n"
            "  C-x o       別ウィンドウへ移動 (続けて o だけで巡回)\n\n"
            "[検索・見出しジャンプ]\n"
            "  C-s         ドキュメント内検索 (consult-line)\n"
            "  M-g o       見出し一覧からジャンプ (consult-outline)\n"
            "  M-s r       フォルダ内を全文検索 (consult-ripgrep)\n\n"
            "[編集の基本]\n"
            "  C-SPC       範囲選択を開始 (Vim の v) ※選択中に打つと置換\n"
            "  M-w / C-w   コピー (y) / カット (d)\n"
            "  C-y / M-y   貼り付け (p) / コピー履歴から選んで貼り付け\n"
            "  C-/         Undo (u)\n"
            "  C-a / C-e   行頭 / 行末へ移動\n"
            "  C-k         カーソルから行末まで削除\n\n"
            "[Markdown / Org の見出し・構造操作]\n"
            "  TAB         見出しの折り畳み / 展開\n"
            "  M-↑ / M-↓   見出し・リスト項目ごと上下に移動\n"
            "  M-← / M-→   見出しレベルやインデントを変更\n"
            "  M-RET       次の見出し / リスト項目を挿入\n"
            "  C-c C-t     (Org) TODO 状態を切替\n"
            "  C-c C-c     チェックボックス切替など文脈アクション\n\n"
            "[執筆・メモ・Git]\n"
            "  C-c c       Org Capture で即メモ (~/org/capture.org)\n"
            "  C-c a       Org Agenda を開く\n"
            "  C-c n p     nngn.dev 新規ブログ記事を作成\n"
            "  C-c n d     nngn.dev 日記エントリを作成\n"
            "  C-c n g     nngn.dev の Magit を開く\n"
            "  C-x g       現在のリポジトリの Magit を開く (? で全操作表示)\n"))))

(global-set-key (kbd "C-c ?") #'my/doc-cheatsheet)
