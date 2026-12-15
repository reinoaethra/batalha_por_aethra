# Checklist de publicação — Batalha por Aethra v1.3.0

- [ ] Backup do repositório atual.
- [ ] Copiar arquivos da v1.3.0 para o repositório Batalha por Aethra.
- [ ] Preservar `config.js` com URL e chave pública do Supabase correto.
- [ ] Confirmar que nenhum segredo/service_role foi publicado.
- [ ] Executar `supabase/migration-v1.3.0.sql` uma vez no banco já atualizado até v1.2.0.
- [ ] Confirmar sucesso da migração sem erros no SQL Editor.
- [ ] Publicar o GitHub Pages e recarregar sem cache.
- [ ] Entrar como anfitrião e abrir uma campanha.
- [ ] Ativar a sessão e iniciar o Mestre Virtual.
- [ ] Entrar como jogador em outro navegador/dispositivo.
- [ ] Registrar votos de dois ou mais integrantes e confirmar sincronização.
- [ ] Resolver uma votação com vencedor único.
- [ ] Testar empate e rodada de desempate.
- [ ] Testar desempate final do anfitrião.
- [ ] Avançar as cenas até concluir o Capítulo I.
- [ ] Conferir flags, missão principal, missão secundária e diário narrativo.
- [ ] Fechar e reabrir a sala e confirmar retomada do ponto salvo.
- [ ] Confirmar que jogador não consegue iniciar, resolver ou avançar cenas.

## Verificação local do pacote

Com Node.js 20 ou superior, dentro da pasta extraída:

```bash
npm run check
```

Os testes locais verificam sintaxe JS, regras puras de votação, arquivos esperados e presença das RPCs protegidas no SQL. Eles não simulam as políticas RLS nem substituem o teste no projeto Supabase real.
