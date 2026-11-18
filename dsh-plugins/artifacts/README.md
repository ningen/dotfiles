# HTML artifacts plugin

A local DSH bundle that adds **Artifacts** to the left sidebar: a library of
self-contained HTML documents the agent publishes, a live sandboxed preview,
and a comment box that turns your note into a normal user turn for the agent.
A successful `artifact_update` resolves the open comments, and the panel polls
the library so the preview refreshes while the agent works.

## Use

1. Refresh the Harness Web page after installing the bundle so the browser half
   loads.
2. Open **Artifacts** from the left sidebar.
3. In chat, ask the agent for an HTML artifact. It calls `artifact_create` and
   the document appears in the panel.
4. Select the artifact, write a comment, and send it. The comment is stored on
   the artifact and sent to the agent in the last active conversation; if none
   is active, a new conversation starts with the comment.
5. The agent calls `artifact_read` / `artifact_update`; a successful update
   resolves the comments and the preview refreshes within a few seconds.

## Tools

| Tool | Purpose |
|---|---|
| `artifact_create` | Publish a new artifact (`title`, `html`, optional `description`). |
| `artifact_update` | Replace an artifact's HTML, optionally rename it, and resolve open comments. |
| `artifact_list` | List artifacts with ids, titles, update times, and open comment counts. |
| `artifact_read` | Read the complete current HTML of one artifact. |
| `artifact_comments` | Read comments on one artifact (open by default). |

## Data

The library lives under `$DSH_HOME/artifacts` by default:

```
$DSH_HOME/artifacts/index.json   artifact metadata and comments
$DSH_HOME/artifacts/<id>.html    one complete HTML document per artifact
```

Set `DSH_ARTIFACTS_DIR` to use another absolute directory. The directory is
created on the first write; files are written atomically with owner-only
permissions.

## Browser API

The panel uses one authenticated route registered on the shared connection
channel, `GET|POST /api/artifacts`:

- `GET` lists the library; `GET ?id=<id>` returns `{ artifact, html }`.
- `POST { action: 'comment', artifactId, text, sessionId }` stores a comment.
- `POST { action: 'resolve', artifactId, commentId }` resolves one comment.
- `POST { action: 'delete', artifactId }` removes the document and metadata.

Artifact HTML is rendered in an `<iframe sandbox="allow-scripts">` with an
opaque origin, so scripts in a document cannot reach the parent application.
Artifacts should be self-contained; external network assets are unreliable and
are not fetched by the Host.

## Install and remove

The bundle is a local package; install it from the package directory with the
Plugin Manager (`install_bundle` target: this directory), or remove the
`@local/dsh-artifacts` bundle when it is no longer wanted. Installing or
removing affects every session in the profile.

## Limitations

- The library is global to the profile, not scoped to one session.
- Comments without an active conversation start a new one instead of being
  attached to a chosen session.
- The panel does not stream changes; it polls every three seconds while open.
- Visual verification in the Harness Web UI is not automated in this bundle;
  theme consistency relies on `--dsw-alias-*` tokens and the panel is verified
  by slot registration, syntax, and the Host store tests.
