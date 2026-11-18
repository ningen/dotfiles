/**
 * Browser half of the HTML artifacts bundle.
 *
 * Registers the left-sidebar launcher and the central panel that lists the
 * artifact library, renders each document in a sandboxed frame, and turns a
 * comment into a normal user turn for the agent that owns the current
 * conversation.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-artifacts',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'artifacts'
    const API = 'api/artifacts'

    const en = {
      panel: 'Artifacts',
      title: 'Artifacts',
      subtitle: 'HTML documents you can view and comment on',
      refresh: 'Refresh',
      retry: 'Retry',
      delete: 'Delete',
      confirmDelete: 'Delete for good',
      cancel: 'Cancel',
      openChat: 'Open chat',
      loading: 'Loading artifacts...',
      listError: 'Could not load the artifact library.',
      emptyTitle: 'No artifacts yet',
      emptyBody: 'Ask the agent in chat to create an HTML artifact. It appears here as soon as artifact_create finishes.',
      selectTitle: 'Select an artifact',
      selectBody: 'Choose a document from the list to preview it and leave a comment.',
      previewUnavailable: 'The HTML for this artifact could not be read.',
      commentsTitle: 'Comments',
      commentsEmpty: 'No comments yet. Describe what should change and the agent will update the document.',
      commentsPlaceholder: 'What should change?',
      send: 'Send to agent',
      sending: 'Sending...',
      resolved: 'Resolved',
      openComments: 'open',
      hintSession: 'The comment becomes a normal message in the current conversation. The agent updates the artifact here.',
      hintNewSession: 'No conversation is active yet, so sending starts a new one with your comment.',
      hintShortcut: 'Ctrl+Enter sends',
      noticeSent: 'Sent to the agent. The preview refreshes when the artifact changes.',
      noticeSentNew: 'Started a new conversation with your comment.',
      noticePromptFailed: 'Comment saved, but sending it to the agent failed: {message}',
      noticeDeleted: 'Artifact deleted.',
      noticeDeleteFailed: 'Could not delete the artifact: {message}',
      confirmHint: 'This removes the HTML file and its comments.',
      updatedJustNow: 'updated just now',
      updatedAt: 'updated {time}',
      commentsCount: '{count} comment(s)',
      notFound: 'This artifact no longer exists.',
    }

    const ja = {
      panel: 'アーティファクト',
      title: 'アーティファクト',
      subtitle: 'HTML ドキュメントを表示してコメントできます',
      refresh: '再読み込み',
      retry: '再試行',
      delete: '削除',
      confirmDelete: '完全に削除',
      cancel: 'キャンセル',
      openChat: '会話を開く',
      loading: 'アーティファクトを読み込み中...',
      listError: 'アーティファクト一覧を読み込めませんでした。',
      emptyTitle: 'アーティファクトはまだありません',
      emptyBody: 'チャットでエージェントに HTML アーティファクトの作成を依頼すると、artifact_create の完了後にここへ表示されます。',
      selectTitle: 'アーティファクトを選択',
      selectBody: '一覧からドキュメントを選ぶと、プレビューとコメントができます。',
      previewUnavailable: 'このアーティファクトの HTML を読み込めませんでした。',
      commentsTitle: 'コメント',
      commentsEmpty: 'まだコメントはありません。変更してほしいことを書くと、エージェントがドキュメントを更新します。',
      commentsPlaceholder: 'どこをどう変えたいですか？',
      send: 'エージェントに送信',
      sending: '送信中...',
      resolved: '解決済み',
      openComments: '未解決',
      hintSession: 'コメントは現在の会話の通常メッセージとして送られ、エージェントがこのアーティファクトを更新します。',
      hintNewSession: '有効な会話がないため、送信するとコメントを添えて新しい会話を開始します。',
      hintShortcut: 'Ctrl+Enter で送信',
      noticeSent: 'エージェントに送信しました。更新されるとプレビューに反映されます。',
      noticeSentNew: 'コメントを添えて新しい会話を開始しました。',
      noticePromptFailed: 'コメントは保存しましたが、エージェントへの送信に失敗しました: {message}',
      noticeDeleted: 'アーティファクトを削除しました。',
      noticeDeleteFailed: 'アーティファクトを削除できませんでした: {message}',
      confirmHint: 'HTML ファイルとコメントが削除されます。',
      updatedJustNow: 'たった今更新',
      updatedAt: '{time} に更新',
      commentsCount: '{count} 件のコメント',
      notFound: 'このアーティファクトは存在しません。',
    }

    /** Shared closure state for the registered components. */
    let runtime = {
      ctx: null,
      t: (key) => key,
      lastSessionId: null,
    }

    function apply(ctx) {
      runtime.ctx = ctx
      ctx.effect(() => ctx.locale.register(NS, { en, ja }), 'artifacts: dictionaries')
      runtime.t = ctx.locale.bind(NS)

      ctx.effect(() => {
        const source = ctx.uiSession.adapter.current
        const remember = () => {
          const binding = source.getSnapshot()
          if (binding !== undefined && typeof binding.key === 'string' && binding.key.length > 0) {
            runtime.lastSessionId = binding.key
          }
        }
        remember()
        return source.subscribe(remember)
      }, 'artifacts: remember the main conversation')

      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: 'artifacts',
        order: 20,
        locale: NS,
        label: () => runtime.t('panel'),
      }, PanelIcon))

      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: 'artifacts',
        locale: NS,
      }, ArtifactsPage))
    }

    /* ------------------------------------------------------------------ */
    /* API                                                                 */
    /* ------------------------------------------------------------------ */

    async function requestJson(input, init) {
      const response = await fetch(input, init)
      let data
      try {
        data = await response.json()
      } catch {
        data = undefined
      }
      if (!response.ok) {
        throw new Error(data?.error?.message ?? `HTTP ${response.status}`)
      }
      if (data === undefined) throw new Error('The Host returned an empty response.')
      return data
    }

    function listUrl() {
      return API
    }

    function detailUrl(id) {
      return `${API}?id=${encodeURIComponent(id)}`
    }

    function post(body) {
      return requestJson(API, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
    }

    function sameDetail(previous, next) {
      return previous !== null
        && previous.artifact.id === next.artifact.id
        && previous.artifact.updatedAt === next.artifact.updatedAt
        && previous.artifact.comments.length === next.artifact.comments.length
        && previous.artifact.unresolvedCommentCount === next.artifact.unresolvedCommentCount
        && previous.html === next.html
    }

    /* ------------------------------------------------------------------ */
    /* Components                                                          */
    /* ------------------------------------------------------------------ */

    function Glyph({ name, size = 16 }) {
      const shared = {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        style: { display: 'block' },
      }
      if (name === 'refresh') {
        return h('svg', shared,
          h('path', { d: 'M20 11a8 8 0 1 0-.6 4.2' }),
          h('path', { d: 'M20 4v6h-6' }))
      }
      if (name === 'send') {
        return h('svg', shared,
          h('path', { d: 'M21 3 10.5 13.5' }),
          h('path', { d: 'M21 3l-6.6 18-3.9-7.5L3 9.6z' }))
      }
      if (name === 'trash') {
        return h('svg', shared,
          h('path', { d: 'M4 7h16' }),
          h('path', { d: 'M9 7V5h6v2' }),
          h('path', { d: 'M6 7l1 13h10l1-13' }),
          h('path', { d: 'M10 11v6M14 11v6' }))
      }
      if (name === 'chat') {
        return h('svg', shared,
          h('path', { d: 'M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z' }))
      }
      if (name === 'check') {
        return h('svg', shared, h('path', { d: 'M5 13l4 4L19 7' }))
      }
      if (name === 'sparkle') {
        return h('svg', shared,
          h('path', { d: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z' }))
      }
      return h('svg', shared, h('circle', { cx: 12, cy: 12, r: 8 }))
    }

    function PanelIcon({ size = 16 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        style: { display: 'block' },
      },
        h('rect', { x: 4, y: 3, width: 13, height: 18, rx: 3 }),
        h('path', { d: 'M8 8h5M8 12h5M8 16h3' }),
        h('path', {
          d: 'M18.5 3.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z',
          fill: 'currentColor',
          stroke: 'none',
        }))
    }

    function ArtifactsPage(props) {
      const t = props.t ?? runtime.t
      const locale = typeof props.locale === 'string' ? props.locale : activeLocale()
      const [artifacts, setArtifacts] = React.useState([])
      const [selectedId, setSelectedId] = React.useState(null)
      const [detail, setDetail] = React.useState(null)
      const [detailFetching, setDetailFetching] = React.useState(false)
      const [detailError, setDetailError] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [loadError, setLoadError] = React.useState(null)
      const [notice, setNotice] = React.useState(null)
      const [commentText, setCommentText] = React.useState('')
      const [sending, setSending] = React.useState(false)
      const [confirmDelete, setConfirmDelete] = React.useState(false)
      const [hasSession, setHasSession] = React.useState(runtime.lastSessionId !== null)

      const selectedRef = React.useRef(null)
      selectedRef.current = selectedId
      const mounted = React.useRef(true)
      const listInflight = React.useRef(false)

      React.useEffect(() => {
        mounted.current = true
        return () => {
          mounted.current = false
        }
      }, [])

      const refreshList = React.useCallback(async (silent) => {
        if (listInflight.current) return
        listInflight.current = true
        try {
          const data = await requestJson(listUrl())
          if (!mounted.current) return
          const items = Array.isArray(data.artifacts) ? data.artifacts : []
          setArtifacts(items)
          setLoadError(null)
          const current = selectedRef.current
          if (current === null || !items.some((item) => item.id === current)) {
            setSelectedId(items.length > 0 ? items[0].id : null)
          }
        } catch (error) {
          if (mounted.current && !silent) setLoadError(messageOf(error))
        } finally {
          listInflight.current = false
          if (mounted.current) setLoading(false)
        }
      }, [])

      const refreshDetail = React.useCallback(async (silent) => {
        const id = selectedRef.current
        if (id === null) return
        try {
          const data = await requestJson(detailUrl(id))
          if (!mounted.current || selectedRef.current !== id) return
          setDetail((previous) => (sameDetail(previous, data) ? previous : data))
        } catch (error) {
          if (mounted.current && !silent) setNotice({ kind: 'error', text: messageOf(error) })
        }
      }, [])

      const retryDetail = async () => {
        const id = selectedRef.current
        if (id === null) return
        setDetailError(null)
        setDetailFetching(true)
        try {
          const data = await requestJson(detailUrl(id))
          if (!mounted.current || selectedRef.current !== id) return
          setDetail(data)
        } catch (error) {
          if (mounted.current) setDetailError(messageOf(error))
        } finally {
          if (mounted.current) setDetailFetching(false)
        }
      }

      React.useEffect(() => {
        void refreshList(false)
        const timer = window.setInterval(() => {
          void refreshList(true)
          void refreshDetail(true)
        }, 3000)
        return () => window.clearInterval(timer)
      }, [refreshList, refreshDetail])

      React.useEffect(() => {
        if (selectedId === null) {
          setDetail(null)
          setDetailError(null)
          setDetailFetching(false)
          return undefined
        }
        let cancelled = false
        setDetail(null)
        setDetailError(null)
        setDetailFetching(true)
        void (async () => {
          try {
            const data = await requestJson(detailUrl(selectedId))
            if (cancelled || !mounted.current || selectedRef.current !== selectedId) return
            setDetail((previous) => (sameDetail(previous, data) ? previous : data))
          } catch (error) {
            if (!cancelled && mounted.current) setDetailError(messageOf(error))
          } finally {
            if (!cancelled && mounted.current) setDetailFetching(false)
          }
        })()
        return () => {
          cancelled = true
        }
      }, [selectedId])

      React.useEffect(() => {
        setConfirmDelete(false)
        setHasSession(runtime.lastSessionId !== null)
      }, [selectedId])

      const selectedMeta = artifacts.find((item) => item.id === selectedId) ?? null
      const comments = detail?.artifact?.comments ?? []
      const openCommentCount = detail?.artifact?.unresolvedCommentCount ?? 0

      const sendComment = async () => {
        const text = commentText.trim()
        const artifact = detail?.artifact
        if (text === '' || artifact === undefined || sending) return
        setSending(true)
        setNotice(null)
        try {
          await post({ action: 'comment', artifactId: artifact.id, text, sessionId: runtime.lastSessionId })
          const prompt = commentPrompt({ artifact, comment: text })
          const sessionId = runtime.lastSessionId
          if (sessionId !== null) {
            const result = await runtime.ctx.remote.session.prompt({
              requestId: newRequestId(),
              sessionId,
              mode: 'queue',
              content: [{ type: 'text', text: prompt }],
              clientTimeZone: browserTimeZone(),
            })
            if (result !== undefined && result.ok === false) {
              throw new Error(result.error?.message ?? t('noticePromptFailed'))
            }
            setNotice({ kind: 'success', text: t('noticeSent') })
          } else {
            runtime.ctx.uiWorkspace.startSession(undefined, { prompt, whenDraftExists: 'append' })
            setNotice({ kind: 'success', text: t('noticeSentNew') })
          }
          setCommentText('')
          window.setTimeout(() => {
            void refreshList(true)
            void refreshDetail(true)
          }, 400)
        } catch (error) {
          setNotice({ kind: 'error', text: t('noticePromptFailed', { message: messageOf(error) }) })
        } finally {
          if (mounted.current) {
            setSending(false)
            setHasSession(runtime.lastSessionId !== null)
          }
        }
      }

      const deleteArtifact = async () => {
        if (detail === null) return
        if (!confirmDelete) {
          setConfirmDelete(true)
          return
        }
        try {
          await post({ action: 'delete', artifactId: detail.artifact.id })
          setConfirmDelete(false)
          setDetail(null)
          setSelectedId(null)
          setNotice({ kind: 'success', text: t('noticeDeleted') })
          await refreshList(true)
        } catch (error) {
          setNotice({ kind: 'error', text: t('noticeDeleteFailed', { message: messageOf(error) }) })
        }
      }

      const openChat = () => {
        runtime.ctx.layout.selectPanel(null)
      }

      const onComposerKeyDown = (event) => {
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault()
          void sendComment()
        }
      }

      return h('div', { className: 'dsh-artifacts' },
        h('style', { key: 'style' }, CSS),
        h('aside', { className: 'dsh-artifacts__list', key: 'list' },
          h('header', { className: 'dsh-artifacts__listhead' },
            h('div', { className: 'dsh-artifacts__heading' },
              h('div', { className: 'dsh-artifacts__eyebrow' }, t('panel')),
              h('h1', { className: 'dsh-artifacts__title' }, t('title')),
              h('p', { className: 'dsh-artifacts__subtitle' }, t('subtitle'))),
            h('button', {
              type: 'button',
              className: 'dsh-artifacts__iconbutton',
              title: t('refresh'),
              'aria-label': t('refresh'),
              onClick: () => {
                void refreshList(false)
                void refreshDetail(false)
              },
            }, h(Glyph, { name: 'refresh', size: 15 }))),
          h('div', { className: 'dsh-artifacts__listbody' },
            loadError !== null && h('div', { className: 'dsh-artifacts__notice', 'data-kind': 'error' },
              h('span', null, loadError),
              h('button', {
                type: 'button',
                className: 'dsh-artifacts__linkbutton',
                onClick: () => {
                  setLoadError(null)
                  setLoading(true)
                  void refreshList(false)
                },
              }, t('retry'))),
            loading && artifacts.length === 0 && h('div', { className: 'dsh-artifacts__muted' }, t('loading')),
            !loading && artifacts.length === 0 && loadError === null && h('div', { className: 'dsh-artifacts__listempty' },
              h('div', { className: 'dsh-artifacts__emptyglyph' }, h(Glyph, { name: 'sparkle', size: 26 })),
              h('p', { className: 'dsh-artifacts__emptytitle' }, t('emptyTitle')),
              h('p', { className: 'dsh-artifacts__emptybody' }, t('emptyBody'))),
            artifacts.map((item) => h('button', {
              key: item.id,
              type: 'button',
              className: 'dsh-artifacts__item',
              'data-active': item.id === selectedId,
              onClick: () => setSelectedId(item.id),
            },
              h('span', { className: 'dsh-artifacts__itemtitle' }, item.title),
              h('span', { className: 'dsh-artifacts__itemmeta' },
                h('span', null, formatTime(item.updatedAt, locale)),
                item.unresolvedComments > 0 && h('span', { className: 'dsh-artifacts__badge' },
                  `${item.unresolvedComments} ${t('openComments')}`)))))),
        h('main', { className: 'dsh-artifacts__stage', key: 'stage' },
          detail !== null
            ? [
              h('header', { className: 'dsh-artifacts__bar', key: 'bar' },
                h('div', { className: 'dsh-artifacts__bartitle' },
                  h('b', { title: detail.artifact.title }, detail.artifact.title),
                  h('span', null, `${detail.artifact.id} · ${t('updatedAt', { time: formatTime(detail.artifact.updatedAt, locale) })}`)),
                h('button', {
                  type: 'button',
                  className: 'dsh-artifacts__button',
                  onClick: openChat,
                }, h(Glyph, { name: 'chat', size: 15 }), t('openChat')),
                confirmDelete
                  ? h('button', {
                    type: 'button',
                    className: 'dsh-artifacts__button dsh-artifacts__button--danger',
                    onClick: () => { void deleteArtifact() },
                  }, h(Glyph, { name: 'trash', size: 15 }), t('confirmDelete'))
                  : h('button', {
                    type: 'button',
                    className: 'dsh-artifacts__button',
                    onClick: () => { void deleteArtifact() },
                  }, h(Glyph, { name: 'trash', size: 15 }), t('delete')),
                confirmDelete && h('button', {
                  type: 'button',
                  className: 'dsh-artifacts__linkbutton',
                  onClick: () => setConfirmDelete(false),
                }, t('cancel'))),
              confirmDelete && h('div', { className: 'dsh-artifacts__notice', 'data-kind': 'warn', key: 'confirm' },
                t('confirmHint')),
              h('div', { className: 'dsh-artifacts__preview', key: 'preview' },
                h('iframe', {
                  className: 'dsh-artifacts__frame',
                  title: detail.artifact.title,
                  sandbox: 'allow-scripts',
                  srcDoc: detail.html,
                })),
            ]
            : h('div', { className: 'dsh-artifacts__empty', key: 'empty' },
              h('div', { className: 'dsh-artifacts__emptyglyph' }, h(Glyph, { name: 'sparkle', size: 28 })),
              h('h2', null,
                artifacts.length === 0 && loading
                  ? t('loading')
                  : loadError !== null
                    ? t('listError')
                    : artifacts.length === 0
                      ? t('emptyTitle')
                      : detailError !== null
                        ? t('previewUnavailable')
                        : detailFetching
                          ? t('loading')
                          : t('selectTitle')),
              h('p', null,
                artifacts.length === 0 && loading
                  ? ''
                  : loadError !== null
                    ? loadError
                    : artifacts.length === 0
                      ? t('emptyBody')
                      : detailError !== null
                        ? detailError
                        : detailFetching
                          ? ''
                          : t('selectBody')),
              (detailError !== null || loadError !== null) && h('button', {
                type: 'button',
                className: 'dsh-artifacts__button dsh-artifacts__button--primary',
                onClick: () => {
                  if (detailError !== null) void retryDetail()
                  else {
                    setLoading(true)
                    void refreshList(false)
                  }
                },
              }, t('retry')))),
        h('section', { className: 'dsh-artifacts__comments', key: 'comments' },
          h('header', { className: 'dsh-artifacts__commentshead' },
            h('div', { className: 'dsh-artifacts__eyebrow' }, t('commentsTitle')),
            openCommentCount > 0 && h('span', { className: 'dsh-artifacts__badge' }, `${openCommentCount} ${t('openComments')}`)),
          h('div', { className: 'dsh-artifacts__commentsbody' },
            selectedMeta === null && h('div', { className: 'dsh-artifacts__muted' }, t('selectBody')),
            selectedMeta !== null && comments.length === 0 && h('div', { className: 'dsh-artifacts__muted' }, t('commentsEmpty')),
            comments.map((comment) => h('article', {
              key: comment.id,
              className: 'dsh-artifacts__comment',
              'data-resolved': comment.resolvedAt !== null,
            },
              h('div', { className: 'dsh-artifacts__commenttext' }, comment.text),
              h('div', { className: 'dsh-artifacts__commentmeta' },
                h('span', null, formatTime(comment.createdAt, locale)),
                comment.resolvedAt !== null && h('span', { className: 'dsh-artifacts__resolved' },
                  h(Glyph, { name: 'check', size: 12 }),
                  t('resolved')))))),
          notice !== null && h('div', {
            className: 'dsh-artifacts__notice',
            'data-kind': notice.kind,
            role: notice.kind === 'error' ? 'alert' : 'status',
          }, notice.text),
          h('div', { className: 'dsh-artifacts__composer' },
            h('textarea', {
              className: 'dsh-artifacts__textarea',
              value: commentText,
              placeholder: t('commentsPlaceholder'),
              'aria-label': t('commentsPlaceholder'),
              disabled: detail === null || sending,
              onChange: (event) => setCommentText(event.target.value),
              onKeyDown: onComposerKeyDown,
            }),
            h('div', { className: 'dsh-artifacts__composerrow' },
              h('button', {
                type: 'button',
                className: 'dsh-artifacts__button dsh-artifacts__button--primary',
                disabled: detail === null || sending || commentText.trim() === '',
                onClick: () => { void sendComment() },
              }, h(Glyph, { name: 'send', size: 15 }), sending ? t('sending') : t('send')),
              h('span', { className: 'dsh-artifacts__hint' }, t('hintShortcut'))),
            h('p', { className: 'dsh-artifacts__hint' }, hasSession ? t('hintSession') : t('hintNewSession')))),
      )
    }

    /* ------------------------------------------------------------------ */
    /* Helpers                                                             */
    /* ------------------------------------------------------------------ */

    function activeLocale() {
      try {
        return runtime.ctx?.locale?.getSnapshot?.().active ?? 'en'
      } catch {
        return 'en'
      }
    }

    function browserTimeZone() {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone
      } catch {
        return 'UTC'
      }
    }

    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function newRequestId() {
      try {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
      } catch {
        // Fall through to a locally unique id.
      }
      return `artifact-comment-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    }

    function formatTime(iso, locale) {
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return iso
      try {
        return date.toLocaleString(locale, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      } catch {
        return date.toLocaleString()
      }
    }

    function commentPrompt({ artifact, comment }) {
      const japanese = String(activeLocale()).toLowerCase().startsWith('ja')
      if (japanese) {
        return [
          `[Artifact comment] 「${artifact.title}」 (id: ${artifact.id})`,
          '',
          'ユーザーが Artifacts パネルから次のコメントを送りました:',
          comment,
          '',
          'artifact_read で現在の HTML を確認したうえで、artifact_update でコメントを反映してください。',
          '更新したら、変更内容を短くユーザーに伝えてください。',
        ].join('\n')
      }
      return [
        `[Artifact comment] "${artifact.title}" (id: ${artifact.id})`,
        '',
        'The user wrote this comment in the Artifacts panel:',
        comment,
        '',
        'Read the current HTML with artifact_read if needed, then apply the comment with artifact_update.',
        'After updating, briefly tell the user what changed.',
      ].join('\n')
    }

    const CSS = `
.dsh-artifacts {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  overflow: hidden;
}
.dsh-artifacts * { box-sizing: border-box; }
.dsh-artifacts button { font: inherit; color: inherit; }
.dsh-artifacts :focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dsh-artifacts__list {
  flex: 0 0 264px;
  width: 264px;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--dsw-alias-bg-layer-1);
  border-right: 1px solid var(--dsw-alias-border-l1);
}
.dsh-artifacts__listhead {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 18px 14px 12px;
}
.dsh-artifacts__heading { min-width: 0; }
.dsh-artifacts__eyebrow {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--dsw-alias-label-secondary);
}
.dsh-artifacts__title { margin: 3px 0 0; font-size: 16px; line-height: 1.25; font-weight: 650; letter-spacing: -0.01em; }
.dsh-artifacts__subtitle { margin: 4px 0 0; font-size: 11.5px; line-height: 1.45; color: var(--dsw-alias-label-secondary); }
.dsh-artifacts__listbody { flex: 1; min-height: 0; overflow: auto; padding: 2px 8px 14px; display: flex; flex-direction: column; gap: 3px; }
.dsh-artifacts__item {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 3px;
  width: 100%;
  padding: 9px 10px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  text-align: left;
  cursor: pointer;
}
.dsh-artifacts__item:hover { background: var(--dsw-alias-bg-layer-2); }
.dsh-artifacts__item[data-active="true"] { background: var(--dsw-alias-bg-base); border-color: var(--dsw-alias-border-l2); }
.dsh-artifacts__itemtitle { font-size: 13px; font-weight: 550; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-artifacts__itemmeta { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--dsw-alias-label-secondary); }
.dsh-artifacts__badge {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 7px;
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-brand-primary);
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
}
.dsh-artifacts__listempty { padding: 18px 10px; display: flex; flex-direction: column; gap: 7px; }
.dsh-artifacts__emptytitle { margin: 0; font-size: 12.5px; font-weight: 600; }
.dsh-artifacts__emptybody { margin: 0; font-size: 11.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
.dsh-artifacts__emptyglyph { color: var(--dsw-alias-brand-primary); opacity: 0.9; }
.dsh-artifacts__muted { padding: 10px 6px; font-size: 12px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
.dsh-artifacts__stage { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.dsh-artifacts__bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 58px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.dsh-artifacts__bartitle { flex: 1; min-width: 0; }
.dsh-artifacts__bartitle b { display: block; font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-artifacts__bartitle span { display: block; margin-top: 2px; font-size: 11px; color: var(--dsw-alias-label-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-artifacts__preview { flex: 1; min-height: 0; padding: 14px; background: var(--dsw-alias-bg-layer-2); }
.dsh-artifacts__frame {
  display: block;
  width: 100%;
  height: 100%;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: #fff;
}
.dsh-artifacts__empty {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 32px;
  text-align: center;
  color: var(--dsw-alias-label-secondary);
}
.dsh-artifacts__empty h2 { margin: 0; font-size: 15px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.dsh-artifacts__empty p { margin: 0; max-width: 360px; font-size: 12.5px; line-height: 1.6; }
.dsh-artifacts__empty .dsh-artifacts__button { margin-top: 8px; }
.dsh-artifacts__button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}
.dsh-artifacts__button:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
.dsh-artifacts__button:disabled { opacity: 0.45; cursor: default; }
.dsh-artifacts__button--primary { background: var(--dsw-alias-brand-primary); border-color: transparent; color: var(--dsw-alias-bg-base); }
.dsh-artifacts__button--primary:hover:not(:disabled) { background: var(--dsw-alias-brand-primary); opacity: 0.9; }
.dsh-artifacts__button--danger { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.dsh-artifacts__iconbutton {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dsh-artifacts__iconbutton:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.dsh-artifacts__linkbutton {
  appearance: none;
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--dsw-alias-brand-primary);
  font-size: 12px;
  cursor: pointer;
}
.dsh-artifacts__notice {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin: 0 12px 8px;
  padding: 8px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-artifacts__notice[data-kind="error"] { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.dsh-artifacts__notice[data-kind="success"] { border-color: var(--dsw-alias-state-success-primary); color: var(--dsw-alias-state-success-primary); }
.dsh-artifacts__notice[data-kind="warn"] { margin: 10px 16px 0; border-color: var(--dsw-alias-state-warn-primary); color: var(--dsw-alias-state-warn-primary); }
.dsh-artifacts__comments {
  flex: 0 0 320px;
  width: 320px;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-left: 1px solid var(--dsw-alias-border-l1);
}
.dsh-artifacts__commentshead { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 18px 16px 10px; }
.dsh-artifacts__commentsbody { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 8px; padding: 2px 12px 12px; }
.dsh-artifacts__comment { border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); padding: 10px; }
.dsh-artifacts__comment[data-resolved="true"] { opacity: 0.55; }
.dsh-artifacts__commenttext { font-size: 12.5px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.dsh-artifacts__commentmeta { display: flex; align-items: center; gap: 8px; margin-top: 7px; font-size: 10.5px; color: var(--dsw-alias-label-secondary); }
.dsh-artifacts__resolved { display: inline-flex; align-items: center; gap: 3px; color: var(--dsw-alias-state-success-primary); }
.dsh-artifacts__composer { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dsh-artifacts__textarea {
  width: 100%;
  min-height: 84px;
  max-height: 180px;
  resize: vertical;
  padding: 9px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
  line-height: 1.55;
}
.dsh-artifacts__textarea::placeholder { color: var(--dsw-alias-label-secondary); }
.dsh-artifacts__textarea:disabled { opacity: 0.55; }
.dsh-artifacts__composerrow { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dsh-artifacts__hint { margin: 0; font-size: 10.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary); }
`

    return {
      inject: ['slots', 'locale', 'remote', 'remote.session', 'uiSession', 'uiWorkspace', 'layout'],
      apply,
    }
  },
})
