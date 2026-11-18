/**
 * Host half of the HTML artifacts bundle.
 *
 * It owns one durable artifact library (`$DSH_HOME/artifacts` by default):
 * complete HTML documents authored by the agent, the comments the user leaves
 * on them, and the authenticated HTTP routes the Artifacts panel uses to read
 * and mutate that library. The matching browser half is `client.js`.
 */
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const API_PATH = '/api/artifacts'
const META_FILE = 'index.json'
const META_VERSION = 1
const MAX_HTML_BYTES = 2 * 1024 * 1024
const MAX_TITLE_CHARS = 120
const MAX_DESCRIPTION_CHARS = 500
const MAX_COMMENT_CHARS = 4000
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/
const HTML_FILE_SUFFIX = '.html'

/** Services needed for the tools, prompt guidance, and browser routes. */
export const inject = ['tools', 'systemPrompt', 'connection']

/** Absolute library directory, overridable for tests and unusual installs. */
export function artifactsDirectory() {
  if (process.env.DSH_ARTIFACTS_DIR !== undefined && process.env.DSH_ARTIFACTS_DIR.trim() !== '') {
    return resolve(process.env.DSH_ARTIFACTS_DIR)
  }
  const home = process.env.DSH_HOME !== undefined && process.env.DSH_HOME.trim() !== ''
    ? resolve(process.env.DSH_HOME)
    : join(homedir(), '.dsh')
  return join(home, 'artifacts')
}

/**
 * Register the artifact tools, their prompt guidance, and the panel routes.
 * @param ctx - Host context carrying tools, prompts, and the authenticated connection.
 */
export function apply(ctx) {
  const store = createArtifactStore(artifactsDirectory())

  ctx.effect(
    () => ctx.systemPrompt.section({
      name: 'tool:artifacts',
      order: ctx.systemPrompt.getSectionOrder('TOOL_SCHEDULE') - 50,
      text: ARTIFACT_PROMPT,
    }),
    'artifacts: prompt guidance',
  )

  for (const definition of artifactTools(store)) {
    ctx.effect(() => ctx.tools.register(definition), `artifacts: tool ${definition.name}`)
  }

  ctx.effect(() => {
    const registration = ctx.connection.fetch.register({
      path: API_PATH,
      methods: ['GET', 'POST'],
      requestBody: 'buffered',
      fetch: (request) => handleRequest(store, request),
    })
    return () => {
      void Promise.resolve(registration).then(
        (dispose) => dispose(),
        () => undefined,
      )
    }
  }, 'artifacts: panel routes')
}

const ARTIFACT_PROMPT = `## HTML artifacts

You can publish self-contained HTML artifacts that the user views in the Artifacts panel (the left sidebar) and comments on there.

- \`artifact_create\` publishes a new artifact. Pass a short title and one complete HTML document. Keep it self-contained: inline all CSS and JavaScript, and do not rely on external network resources.
- \`artifact_update\` replaces the HTML of an existing artifact (or only its title). The panel refreshes automatically, and a successful update resolves every open comment on that artifact.
- \`artifact_list\`, \`artifact_read\`, and \`artifact_comments\` inspect what is published.
- A user message that starts with \`[Artifact comment]\` was written in the Artifacts panel and names one artifact. Address it by updating that artifact with \`artifact_update\`, then briefly tell the user what changed.`

/**
 * Build the model-facing tool definitions backed by one store.
 * @param store - artifact library operations.
 * @returns tool definitions to register.
 */
function artifactTools(store) {
  const text = (value) => [{ type: 'text', text: value }]
  const renderJson = (_args, value) => text(JSON.stringify(value, null, 2))

  return [
    {
      name: 'artifact_create',
      description: 'Publish a new self-contained HTML artifact in the Artifacts panel. Use a complete HTML document with inline CSS and JavaScript; external network assets are not reliable.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short human title shown in the artifact list.' },
          html: { type: 'string', description: 'Complete HTML document, at most 2 MiB.' },
          description: { type: 'string', description: 'Optional one-line note about the artifact.' },
        },
        required: ['title', 'html'],
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            path: { type: 'string' },
            createdAt: { type: 'string' },
          },
          required: ['id', 'title', 'path', 'createdAt'],
          additionalProperties: false,
        },
        render: (_args, value) => text(`Created artifact "${value.title}" (id: ${value.id}). It is listed in the Artifacts panel and refreshes there automatically.`),
      },
      execute(args) {
        return store.create(args)
      },
    },
    {
      name: 'artifact_update',
      description: 'Replace the HTML of an existing artifact, optionally rename it, and resolve every open comment on it. The user sees the new document in the Artifacts panel.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Artifact id from artifact_list or artifact_create.' },
          html: { type: 'string', description: 'Complete replacement HTML document, at most 2 MiB.' },
          title: { type: 'string', description: 'Optional new title.' },
        },
        required: ['id', 'html'],
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            updatedAt: { type: 'string' },
            resolvedComments: { type: 'integer' },
          },
          required: ['id', 'title', 'updatedAt', 'resolvedComments'],
          additionalProperties: false,
        },
        render: (_args, value) => text(`Updated artifact "${value.title}" (id: ${value.id}). Resolved ${value.resolvedComments} open comment(s).`),
      },
      execute(args) {
        return store.update(args)
      },
    },
    {
      name: 'artifact_list',
      description: 'List published HTML artifacts with their ids, titles, update times, and open comment counts.',
      parameters: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            artifacts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  title: { type: 'string' },
                  description: { type: 'string' },
                  updatedAt: { type: 'string' },
                  unresolvedComments: { type: 'integer' },
                },
                required: ['id', 'title', 'description', 'updatedAt', 'unresolvedComments'],
                additionalProperties: false,
              },
            },
          },
          required: ['artifacts'],
          additionalProperties: false,
        },
        render: (_args, value) => {
          if (value.artifacts.length === 0) return text('No HTML artifacts are published yet.')
          return text(value.artifacts
            .map((item) => `${item.id} | ${item.title} | updated ${item.updatedAt} | ${item.unresolvedComments} open comment(s)`)
            .join('\n'))
        },
      },
      execute() {
        return store.list()
      },
    },
    {
      name: 'artifact_read',
      description: 'Read the complete current HTML of one artifact. Use it before editing an artifact whose contents you did not create in this turn.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Artifact id.' },
        },
        required: ['id'],
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            html: { type: 'string' },
            updatedAt: { type: 'string' },
          },
          required: ['id', 'title', 'html', 'updatedAt'],
          additionalProperties: false,
        },
        render: renderJson,
      },
      execute(args) {
        return store.read(args.id)
      },
    },
    {
      name: 'artifact_comments',
      description: 'Read the user comments attached to one artifact, newest last. Open comments are the ones a successful artifact_update resolves.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Artifact id.' },
          includeResolved: { type: 'boolean', description: 'Include already resolved comments. Defaults to false.' },
        },
        required: ['id'],
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            comments: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  text: { type: 'string' },
                  createdAt: { type: 'string' },
                  resolvedAt: { oneOf: [{ type: 'string' }, { type: 'null' }] },
                },
                required: ['id', 'text', 'createdAt', 'resolvedAt'],
                additionalProperties: false,
              },
            },
          },
          required: ['id', 'comments'],
          additionalProperties: false,
        },
        render: (_args, value) => {
          if (value.comments.length === 0) return text(`No comments on artifact ${value.id}.`)
          return text(value.comments
            .map((comment) => `${comment.resolvedAt === null ? 'OPEN' : 'resolved'} ${comment.createdAt} · ${comment.text}`)
            .join('\n'))
        },
      },
      execute(args) {
        return store.comments(args.id, args.includeResolved === true)
      },
    },
  ]
}

/**
 * One serialized artifact library over the metadata index plus sibling HTML files.
 * @param root - absolute library directory.
 */
function createArtifactStore(root) {
  const indexFile = join(root, META_FILE)
  let lock = Promise.resolve()

  const exclusive = (operation) => {
    const next = lock.then(operation, operation)
    lock = next.then(() => undefined, () => undefined)
    return next
  }

  async function ensureRoot() {
    await mkdir(root, { recursive: true, mode: 0o700 })
  }

  async function readState() {
    let raw
    try {
      raw = await readFile(indexFile, 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') return { version: META_VERSION, artifacts: [] }
      throw error
    }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch (error) {
      throw new Error(`artifacts: ${indexFile} is not valid JSON (${error.message})`)
    }
    if (parsed === null || typeof parsed !== 'object' || !Array.isArray(parsed.artifacts)) {
      throw new Error(`artifacts: ${indexFile} does not contain an artifacts array`)
    }
    return {
      version: META_VERSION,
      artifacts: parsed.artifacts.map(normalizeArtifact),
    }
  }

  async function writeState(state) {
    await ensureRoot()
    const temporary = `${indexFile}.${process.pid}.${Date.now()}.${randomBytes(4).toString('hex')}.tmp`
    await writeFile(temporary, `${JSON.stringify({ version: META_VERSION, artifacts: state.artifacts }, null, 2)}\n`, { mode: 0o600 })
    await rename(temporary, indexFile)
  }

  const htmlPath = (id) => join(root, `${id}${HTML_FILE_SUFFIX}`)

  function findOrThrow(state, id) {
    const artifact = state.artifacts.find((candidate) => candidate.id === id)
    if (artifact === undefined) throw notFound(`Artifact "${id}" does not exist.`)
    return artifact
  }

  async function create({ title, html, description }) {
    const cleanTitle = cleanText(title, 'title', MAX_TITLE_CHARS, true)
    const cleanHtml = cleanHtmlDocument(html)
    const cleanDescription = description === undefined ? '' : cleanText(description, 'description', MAX_DESCRIPTION_CHARS, false)
    return exclusive(async () => {
      const state = await readState()
      const now = new Date().toISOString()
      const id = uniqueId(slugOf(cleanTitle), state.artifacts)
      const file = htmlPath(id)
      await ensureRoot()
      await writeFile(file, cleanHtml, { mode: 0o600 })
      try {
        state.artifacts.push({
          id,
          title: cleanTitle,
          description: cleanDescription,
          createdAt: now,
          updatedAt: now,
          comments: [],
        })
        await writeState(state)
      } catch (error) {
        await unlink(file).catch(() => undefined)
        throw error
      }
      return { id, title: cleanTitle, path: file, createdAt: now }
    })
  }

  async function update({ id, html, title }) {
    const artifactId = cleanId(id)
    const cleanHtml = cleanHtmlDocument(html)
    const cleanTitle = title === undefined ? undefined : cleanText(title, 'title', MAX_TITLE_CHARS, true)
    return exclusive(async () => {
      const state = await readState()
      const artifact = findOrThrow(state, artifactId)
      const now = new Date().toISOString()
      await ensureRoot()
      await writeFile(htmlPath(artifactId), cleanHtml, { mode: 0o600 })
      if (cleanTitle !== undefined) artifact.title = cleanTitle
      artifact.updatedAt = now
      let resolvedComments = 0
      for (const comment of artifact.comments) {
        if (comment.resolvedAt === null) {
          comment.resolvedAt = now
          resolvedComments += 1
        }
      }
      await writeState(state)
      return { id: artifact.id, title: artifact.title, updatedAt: artifact.updatedAt, resolvedComments }
    })
  }

  async function list() {
    const state = await readState()
    return {
      artifacts: state.artifacts
        .map((artifact) => ({
          id: artifact.id,
          title: artifact.title,
          description: artifact.description,
          updatedAt: artifact.updatedAt,
          unresolvedComments: artifact.comments.filter((comment) => comment.resolvedAt === null).length,
        }))
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
    }
  }

  async function detail(id) {
    const cleanArtifactId = cleanId(id)
    const state = await readState()
    const artifact = findOrThrow(state, cleanArtifactId)
    const html = await readFile(htmlPath(cleanArtifactId), 'utf8')
    return { artifact: publicArtifact(artifact), html }
  }

  async function read(id) {
    const result = await detail(id)
    return {
      id: result.artifact.id,
      title: result.artifact.title,
      html: result.html,
      updatedAt: result.artifact.updatedAt,
    }
  }

  async function comments(id, includeResolved) {
    const cleanArtifactId = cleanId(id)
    const state = await readState()
    const artifact = findOrThrow(state, cleanArtifactId)
    const items = artifact.comments
      .filter((comment) => includeResolved || comment.resolvedAt === null)
      .map((comment) => ({
        id: comment.id,
        text: comment.text,
        createdAt: comment.createdAt,
        resolvedAt: comment.resolvedAt,
      }))
    return { id: artifact.id, comments: items }
  }

  async function addComment({ id, text, sessionId }) {
    const cleanArtifactId = cleanId(id)
    const cleanComment = cleanText(text, 'comment', MAX_COMMENT_CHARS, true)
    return exclusive(async () => {
      const state = await readState()
      const artifact = findOrThrow(state, cleanArtifactId)
      const comment = {
        id: `c-${randomBytes(6).toString('hex')}`,
        text: cleanComment,
        createdAt: new Date().toISOString(),
        resolvedAt: null,
        sessionId: typeof sessionId === 'string' && sessionId.length > 0 ? sessionId.slice(0, 128) : null,
      }
      artifact.comments.push(comment)
      await writeState(state)
      return { comment, artifact: publicArtifact(artifact) }
    })
  }

  async function resolveComment({ id, commentId }) {
    const cleanArtifactId = cleanId(id)
    const cleanCommentId = typeof commentId === 'string' ? commentId : ''
    return exclusive(async () => {
      const state = await readState()
      const artifact = findOrThrow(state, cleanArtifactId)
      const comment = artifact.comments.find((candidate) => candidate.id === cleanCommentId)
      if (comment === undefined) throw notFound(`Comment "${cleanCommentId}" does not exist.`)
      if (comment.resolvedAt === null) {
        comment.resolvedAt = new Date().toISOString()
        await writeState(state)
      }
      return { artifact: publicArtifact(artifact) }
    })
  }

  async function remove(id) {
    const cleanArtifactId = cleanId(id)
    return exclusive(async () => {
      const state = await readState()
      const artifact = findOrThrow(state, cleanArtifactId)
      state.artifacts = state.artifacts.filter((candidate) => candidate.id !== artifact.id)
      await writeState(state)
      await unlink(htmlPath(artifact.id)).catch((error) => {
        if (error?.code !== 'ENOENT') throw error
      })
      return { deleted: true, id: artifact.id }
    })
  }

  return {
    create,
    update,
    list,
    detail,
    read,
    comments,
    addComment,
    resolveComment,
    remove,
  }
}

/**
 * Serve the browser half from the authenticated API channel.
 * @param store - artifact library.
 * @param request - exact Fetch request below the registered prefix.
 * @returns JSON response.
 */
async function handleRequest(store, request) {
  try {
    const url = new URL(request.url)
    const rawId = url.searchParams.get('id')
    const id = rawId === null || rawId === '' ? undefined : rawId

    if (request.method === 'GET') {
      if (id === undefined) return jsonResponse(await store.list())
      return jsonResponse(await store.detail(id))
    }

    if (request.method !== 'POST') return jsonResponse({ error: { code: 'method', message: 'Only GET and POST are supported.' } }, 405)
    const declared = Number(request.headers.get('content-length') ?? '0')
    if (Number.isFinite(declared) && declared > MAX_HTML_BYTES + 64 * 1024) {
      return jsonResponse({ error: { code: 'too-large', message: 'Request body is too large.' } }, 413)
    }
    const body = await request.json().catch(() => undefined)
    if (body === null || typeof body !== 'object') {
      return jsonResponse({ error: { code: 'bad-request', message: 'A JSON object body is required.' } }, 400)
    }
    switch (body.action) {
      case 'comment':
        return jsonResponse(await store.addComment({
          id: body.artifactId,
          text: body.text,
          sessionId: body.sessionId,
        }))
      case 'resolve':
        return jsonResponse(await store.resolveComment({ id: body.artifactId, commentId: body.commentId }))
      case 'delete':
        return jsonResponse(await store.remove(body.artifactId))
      default:
        return jsonResponse({ error: { code: 'bad-request', message: 'Unknown action.' } }, 400)
    }
  } catch (error) {
    const status = error?.code === 'not-found' ? 404 : 400
    return jsonResponse({ error: { code: error?.code ?? 'bad-request', message: String(error?.message ?? error) } }, status)
  }
}

function jsonResponse(value, status = 200) {
  return Response.json(value, {
    status,
    headers: { 'cache-control': 'no-store' },
  })
}

function publicArtifact(artifact) {
  return {
    id: artifact.id,
    title: artifact.title,
    description: artifact.description,
    createdAt: artifact.createdAt,
    updatedAt: artifact.updatedAt,
    commentCount: artifact.comments.length,
    unresolvedCommentCount: artifact.comments.filter((comment) => comment.resolvedAt === null).length,
    comments: artifact.comments.map((comment) => ({
      id: comment.id,
      text: comment.text,
      createdAt: comment.createdAt,
      resolvedAt: comment.resolvedAt,
      sessionId: comment.sessionId,
    })),
  }
}

function normalizeArtifact(value) {
  if (value === null || typeof value !== 'object') throw new Error('artifacts: malformed artifact record')
  const id = typeof value.id === 'string' && ID_PATTERN.test(value.id) ? value.id : undefined
  if (id === undefined) throw new Error('artifacts: malformed artifact id in index')
  return {
    id,
    title: typeof value.title === 'string' ? value.title : id,
    description: typeof value.description === 'string' ? value.description : '',
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date(0).toISOString(),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date(0).toISOString(),
    comments: Array.isArray(value.comments)
      ? value.comments
        .filter((comment) => comment !== null && typeof comment === 'object')
        .map((comment) => ({
          id: typeof comment.id === 'string' ? comment.id : `c-${randomBytes(4).toString('hex')}`,
          text: typeof comment.text === 'string' ? comment.text : '',
          createdAt: typeof comment.createdAt === 'string' ? comment.createdAt : new Date(0).toISOString(),
          resolvedAt: typeof comment.resolvedAt === 'string' ? comment.resolvedAt : null,
          sessionId: typeof comment.sessionId === 'string' ? comment.sessionId : null,
        }))
      : [],
  }
}

function cleanId(value) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    throw badRequest('A valid artifact id is required.')
  }
  return value
}

function cleanText(value, label, maxChars, required) {
  if (typeof value !== 'string') throw badRequest(`The ${label} must be a string.`)
  const trimmed = value.trim()
  if (required && trimmed === '') throw badRequest(`The ${label} cannot be empty.`)
  if (trimmed.length > maxChars) throw badRequest(`The ${label} is limited to ${maxChars} characters.`)
  return trimmed
}

function cleanHtmlDocument(value) {
  if (typeof value !== 'string' || value.trim() === '') throw badRequest('The html must be a non-empty string.')
  const bytes = Buffer.byteLength(value, 'utf8')
  if (bytes > MAX_HTML_BYTES) throw badRequest(`The html is ${bytes} bytes; the limit is ${MAX_HTML_BYTES} bytes.`)
  return value
}

function slugOf(title) {
  const slug = title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '')
  return slug === '' ? 'artifact' : slug
}

function uniqueId(base, artifacts) {
  const taken = new Set(artifacts.map((artifact) => artifact.id))
  for (let attempt = 0; attempt < 64; attempt += 1) {
    const id = `${base}-${randomBytes(3).toString('hex')}`
    if (!taken.has(id)) return id
  }
  return `${base}-${Date.now().toString(36)}`
}

function notFound(message) {
  const error = new Error(message)
  error.code = 'not-found'
  return error
}

function badRequest(message) {
  const error = new Error(message)
  error.code = 'bad-request'
  return error
}
