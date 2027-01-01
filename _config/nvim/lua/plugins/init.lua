return {
	{
		"nvim-mini/mini.icons",
		lazy = false,
		config = function()
			require("mini.icons").setup({})
			-- Provide the nvim-web-devicons API through mini.icons so plugins like
			-- neo-tree do not need a second icon package.
			require("mini.icons").mock_nvim_web_devicons()
		end,
	},

	{
		"folke/which-key.nvim",
		lazy = false,
		config = function()
			require("which-key").setup({})
		end,
	},

	{
		"Saghen/blink.cmp",
		version = "1.*",
		lazy = false,
		config = function()
			require("blink.cmp").setup({
				keymap = { preset = "enter" },
				appearance = { nerd_font_variant = "mono" },
				completion = { documentation = { auto_show = true } },
				sources = { default = { "lsp", "path", "snippets", "buffer" } },
				fuzzy = { implementation = "prefer_rust_with_warning" },
			})
		end,
	},

	{
		"stevearc/conform.nvim",
		lazy = false,
		config = function()
			local conform = require("conform")
			conform.setup({
				formatters_by_ft = {
					lua = { "stylua" },
					python = { "black" },
					typescript = { "prettierd" },
					typescriptreact = { "prettierd" },
				},
				format_on_save = {
					timeout_ms = 500,
					lsp_format = "fallback",
				},
			})

			vim.o.formatexpr = "v:lua.require'conform'.formatexpr()"
			vim.keymap.set("", "<leader>f", function()
				conform.format({ async = true, lsp_format = "fallback" })
			end, { desc = "Format buffer" })
		end,
	},

	{
		"nvim-treesitter/nvim-treesitter",
		lazy = false,
		config = function()
			-- nvim-treesitter の highlight クエリは runtime/queries/ 配下に同梱されている。
			-- lazy.nvim はプラグインのルートディレクトリしか runtimepath に追加しないため、
			-- runtime/ サブディレクトリを明示的に追加する（これがないと highlight が全滅する）
			vim.opt.rtp:append(vim.fn.stdpath("data") .. "/lazy/nvim-treesitter/runtime")

			local treesitter = require("nvim-treesitter")
			treesitter.setup()
			treesitter.install({
				"astro",
				"css",
				"go",
				"gomod",
				"html",
				"javascript",
				"rust",
				"typescript",
				"tsx",
			})

			vim.api.nvim_create_autocmd("FileType", {
				group = vim.api.nvim_create_augroup("vim-treesitter-start", { clear = true }),
				callback = function()
					pcall(vim.treesitter.start)
				end,
			})
		end,
	},

	{
		"folke/snacks.nvim",
		lazy = false,
		config = function()
			local Snacks = require("snacks")
			Snacks.setup({
				picker = {
					enabled = true,
					sources = {
						files = {
							hidden = true,
						},
					},
				},
				indent = { enabled = true },
				terminal = { enabled = true },
			})

			local pi_terms = {}

			local function toggle_pi()
				local cur_buf = vim.api.nvim_get_current_buf()
				for cwd, term in pairs(pi_terms) do
					if term:buf_valid() and term.buf == cur_buf then
						term:toggle()
						return
					elseif not term:buf_valid() then
						pi_terms[cwd] = nil
					end
				end

				local cwd = vim.fs.root(cur_buf, { "Cargo.toml", ".git" }) or vim.fn.getcwd()
				local term = pi_terms[cwd]
				if term and term:buf_valid() then
					term:toggle()
					return
				end

				if vim.fn.executable("pi") == 0 then
					vim.notify("pi が見つかりません（PATH を確認してください）", vim.log.levels.ERROR)
					return
				end

				pi_terms[cwd] = Snacks.terminal.open("pi", {
					cwd = cwd,
					win = {
						position = "right",
						width = 0.4,
					},
				})
			end

			vim.keymap.set("n", "<leader>p", toggle_pi, { desc = "Toggle pi" })

			local cargo_term = nil

			local function run_cargo(args, opts)
				local root = vim.fs.root(0, { "Cargo.toml" })
				if not root then
					vim.notify("Cargo.toml が見つかりません", vim.log.levels.WARN)
					return
				end

				if vim.bo.modified and vim.api.nvim_buf_get_name(0) ~= "" then
					vim.cmd("silent write")
				end

				if cargo_term and cargo_term:buf_valid() then
					pcall(vim.api.nvim_buf_delete, cargo_term.buf, { force = true })
				end

				local cmd = vim.list_extend({ "cargo" }, args)
				cargo_term = Snacks.terminal.open(
					cmd,
					vim.tbl_deep_extend("force", {
						cwd = root,
						auto_close = false,
						win = {
							position = "bottom",
							height = 0.3,
							keys = {
								q = "close",
							},
						},
					}, opts or {})
				)
			end

			vim.api.nvim_create_autocmd("FileType", {
				group = vim.api.nvim_create_augroup("rust-cargo-runner", { clear = true }),
				pattern = "rust",
				callback = function(args)
					vim.keymap.set("n", "<leader>rr", function()
						run_cargo({ "run" }, { interactive = true })
					end, { buffer = args.buf, desc = "Cargo run" })

					vim.keymap.set("n", "<leader>rt", function()
						run_cargo({ "test" }, { interactive = false })
					end, { buffer = args.buf, desc = "Cargo test" })
				end,
			})

			vim.keymap.set("n", "<leader>fp", function()
				Snacks.picker.keymaps()
			end, { desc = "Command Palette" })

			vim.keymap.set("n", "<leader>ff", function()
				local _ = vim.fn.systemlist("git rev-parse --show-toplevel")[1]
				if vim.v.shell_error == 0 then
					Snacks.picker.git_files({ hidden = true })
				else
					Snacks.picker.files({ hidden = true })
				end
			end, { desc = "Find files" })

			vim.keymap.set("n", "<leader>fg", function()
				Snacks.picker.grep()
			end, { desc = "Live grep" })

			vim.keymap.set("n", "<leader>fw", function()
				Snacks.picker.grep_word()
			end, { desc = "Grep cursor string" })

			vim.keymap.set("n", "<leader>gs", function()
				Snacks.picker.git_status()
			end, { desc = "show git status" })

			vim.keymap.set("n", "<leader>gb", function()
				Snacks.picker.git_branches()
			end, { desc = "show git branches" })

			vim.keymap.set("n", "<leader>gc", function()
				Snacks.picker.git_log()
			end, { desc = "show git commits" })
		end,
	},

	{
		"stevearc/oil.nvim",
		lazy = false,
		config = function()
			local oil = require("oil")
			oil.setup({})

			-- Oil accepts preview options for each open call. Make preview the default while
			-- preserving an explicit choice from the caller.
			local function open_with_preview(open)
				return function(dir, opts, cb)
					if not opts or opts.preview == nil then
						opts = vim.tbl_extend("keep", opts or {}, { preview = {} })
					end
					return open(dir, opts, cb)
				end
			end

			oil.open = open_with_preview(oil.open)
			oil.open_float = open_with_preview(oil.open_float)
		end,
	},

	{
		"nvim-neo-tree/neo-tree.nvim",
		version = "3.*",
		lazy = false,
		dependencies = {
			"nvim-lua/plenary.nvim",
			"MunifTanjim/nui.nvim",
		},
		config = function()
			require("neo-tree").setup({
				close_if_last_window = true,
				popup_border_style = "rounded",
				filesystem = {
					filtered_items = {
						visible = true,
						hide_dotfiles = true,
						hide_gitignored = true,
					},
				},
				window = {
					mappings = {
						["<CR>"] = "open",
						["o"] = "open",
						["s"] = "open_split",
						["v"] = "open_vsplit",
						["t"] = "open_tabnew",
						["a"] = "add",
						["d"] = "delete",
						["r"] = "rename",
						["y"] = "copy_to_clipboard",
						["x"] = "cut_to_clipboard",
						["p"] = "paste_from_clipboard",
						["h"] = "close_node",
						["l"] = "open",
						["H"] = "toggle_hidden",
						["R"] = "refresh",
						["?"] = "show_help",
						["q"] = "close_window",
					},
				},
			})
		end,
	},
}
