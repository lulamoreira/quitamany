<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Organization-aware server processing
- Resolve authenticated organization IDs through the user's `minha_organizacao` RPC; resolve signed Instagram webhook entries through their exact Instagram account ID, so server processing never assumes a singleton connection.
- Scope publication and verification to each configuration's organization; cron processes all configurations independently, while manual actions process only the caller's organization.
- Database tenant isolation uses restrictive policies alongside existing role policies; keep public media links separate from organization-scoped file listing so published media remains accessible.
- Entry is invite-only: `convites` + `aceitar_convite` RPC; the invite token is kept in localStorage (`src/lib/convite.ts`) across login and accepted once in the authenticated layout. Platform-only features check `eh_dono_plataforma` (server: `assertDonoPlataforma`; UI: `useDonoPlataforma`).
- Fase 5: IA só para o dono da plataforma até haver créditos pagos (exigirEquipe + assertDonoPlataforma + UI via useDonoPlataforma).
