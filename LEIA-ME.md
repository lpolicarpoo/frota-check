# FrotaCheck — Gestão de frota

Protótipo funcional (HTML + JavaScript, sem instalação) com 4 perfis.

## Como abrir
Na pasta `frotacheck`, rode um servidor simples e abra no navegador (ou no celular, na mesma rede):

```
python3 -m http.server 8765
```
Acesse `http://localhost:8765` e entre com usuário e senha (90 dias de dados fictícios).

## Login e senhas
- Cada pessoa tem **usuário e senha**. O **gestor de frota** cadastra os motoristas em *Usuários e senhas* e define uma
  **senha provisória** (ou gera uma de 6 números). O gerencial cadastra qualquer perfil.
- No **primeiro acesso** a pessoa é obrigada a criar uma senha nova (mín. 4 caracteres, diferente da provisória).
- **Master** (`lucas@novarental.net.br`): acesso total, cria/edita/bloqueia/exclui qualquer usuário (inclusive gerenciais e
  outros masters). O gerencial não consegue alterar um master. O último master não pode ser excluído.
- Esqueceu a senha: o gestor gera nova senha provisória (a troca volta a ser obrigatória). Também é possível bloquear o acesso.
- 5 tentativas erradas bloqueiam o login por 30 segundos. Senhas são guardadas com hash SHA-256 + sal (nunca em texto).
- Acessos de demonstração: `joao`, `carlos`, `marcos`, `antonio` (senha `1234`, trocam no 1º acesso), `fernanda` / `gestor123`
  (gestor), `ricardo` / `fin123` (financeiro), `patricia` / `admin123` (gerencial).

## Perfis
- **Motorista** — botões grandes (Saída / Retorno / Manutenção / Abasteci), áudio 🔊 em cada passo, ditado por voz 🎤.
  Checklist em 9 passos: veículo → KM e combustível → 29 itens (vazamentos, melado de óleo, níveis, luzes, segurança, cabine, documentos)
  → pneus com desenho do eixo e calibragem (PSI) → 8 fotos por ângulo (5 obrigatórias) → vídeo → selfie → assinatura com o dedo → enviar.
  Problema marcado exige foto e abre OS automática para o gestor. Rascunho salvo a cada toque (pode fechar e continuar).
- **Gestor de frota** — painel com alertas, status da frota, OS (corretiva/preventiva, custos peças + mão de obra, anexos/NF),
  plano preventivo com previsão de data pelo km/dia, agenda sugerida nos dias ociosos, abastecimento e consumo km/L,
  delegação de tarefas aos motoristas, documentos/seguro/CNH com vencimento, relatórios (imprimir/PDF e CSV), cadastro de veículos
  (placa, RENAVAM, chassi, óleos, filtros, seguro, documentos).
- **Financeiro** — recebimentos de clientes por veículo, despesas extras, financiamentos/leasing/dívidas ativas com parcelas.
- **Gerencial** — tudo acima + viabilidade por veículo (lucro/prejuízo, margem, custo/km), maiores despesas, dias rodando × oficina × ociosos,
  gargalos com recomendações e ranking de motoristas.

## Otimização de mídia
Fotos são reduzidas no próprio celular (máx. 1280 px, JPEG 72%) e carimbadas com data/hora, placa e motorista. Vídeos limitados a 80 MB (~60 s).

## Limitações do protótipo (próximos passos para produção)
- Dados ficam **somente no navegador** de quem usa (localStorage + IndexedDB). Para várias pessoas usarem juntas é preciso um servidor/banco
  (ex.: API + PostgreSQL + armazenamento de arquivos S3). O login atual roda no navegador: em produção a verificação da senha
  precisa ir para o servidor (bcrypt/argon2 + sessão segura via HTTPS).
- Sem envio offline em fila para o servidor, sem GPS, sem notificação por WhatsApp/e-mail.
- Compressão de vídeo no servidor (transcodificação) recomendada.

## Serviços externos e equipamentos (Rental Manager)
- **Serviços externos** (menu Gestão): cada serviço (remoção, entrega, coleta…) guarda o **nº da OS do Rental Manager**, o cliente, o veículo, o motorista e os equipamentos que vão junto.
- **Equipamentos e acessórios**: cadastro de paleteiras, tartarugas, macacos, cabos, cintas, dormentes etc., com foto, quantidade e valor. O sistema mostra quantos estão na base, em campo, faltando ou com avaria.
- **Motorista**:
  1. Faz o checklist de saída do veículo; o serviço só libera depois disso.
  2. Fotografa cada item na saída.
  3. No retorno, informa quantos itens voltaram, se voltaram bons ou com avaria, e tira fotos.
  4. Informa o KM e assina.
- Item faltando ou avariado gera uma **pendência** e um alerta no painel. O gestor resolve a pendência como "encontrado/reparado" ou "dar baixa" no estoque.
- Não há integração automática com o Rental Manager. O vínculo é pelo número da OS, e uma integração exigiria a API do Rental Manager.

## Usuário master
- Pode criar, editar e excluir qualquer usuário e qualquer registro (veículos, checklists, abastecimentos, OS, lançamentos, serviços).
- O master **não pode ser excluído** nem editado por outros perfis. Todos os demais usuários podem ser excluídos; o histórico deles é mantido.

## Acesso online e banco de dados (Supabase)
- **Site:** https://lpolicarpoo.github.io/frota-check/ (GitHub Pages).
- **Banco de dados:** projeto Supabase **FrotaCheck**, região São Paulo, plano gratuito.
  - Todos os registros ficam na tabela `records`, com coleção, id e dados em JSON.
  - Os usuários ficam em `profiles`, ligados ao Supabase Auth.
  - As alterações aparecem em tempo real em todos os aparelhos.
- **Fotos e vídeos:** bucket privado `media` no Supabase Storage. O aparelho guarda uma cópia e envia quando há internet.
- **Login:** Supabase Auth.
  - Usuários sem "@" entram com o nome de usuário; internamente o login vira `usuario@usuarios.frotacheck.app`. Nenhum e-mail é enviado.
- **Gestão de usuários:** criar, editar, bloquear e excluir passa pela Edge Function `admin-users` (`supabase/functions/admin-users`), que confere as permissões no servidor. O master não pode ser excluído.
- **Segurança:** RLS ativo.
  - Sem login, nada é lido nem gravado.
  - Usuário bloqueado perde o acesso.
  - Só gestor, financeiro, gerencial e master podem excluir registros.
- **Sem conexão:** os dados ficam no aparelho e são enviados quando a internet volta.

## Vistoria de veículo — entrega (retirada) e devolução
- A **entrega** é a retirada do veículo por funcionário ou motorista da Nova Rental; a **devolução** é a volta dele.
- Segue o mesmo modelo do checklist de vistoria e conservação em papel, com as seções:
  1. Identificação
  2. **Fotos do veículo**: frente, traseira, laterais e painel/hodômetro (obrigatórias), interior e outras. Dá para tirar na hora ou escolher da galeria.
  3. Inspeção física A–E, com OK / AV / NA em cada item
  4. Registro de avarias
  5. Observações e providências
  6. Declaração: nome do vistoriador; nome completo e CPF (validado) de quem retira ou devolve
- Pode ser preenchida pela página web:
  - pelo **motorista**, no botão "Vistoria de veículo";
  - pela **gestão**, no menu "Vistorias (entrega/devolução)".
- **Conclusão em tela própria:** ao tocar em Finalizar, abre uma tela para cada pessoa **assinar** e depois **tirar a selfie** (câmera frontal dentro da tela; se o aparelho não permitir, abre a câmera do sistema).
- **Local (GPS):** no fim, o aparelho registra o local da retirada ou da devolução, com endereço, coordenadas e precisão. Se a localização for negada, dá para tentar de novo ou concluir mesmo assim, e a vistoria fica marcada como **SEM LOCALIZAÇÃO**. O endereço vem do OpenStreetMap.
- Item marcado como AV exige descrição e aceita fotos.
- Na **devolução**, o vistoriador escolhe a retirada correspondente. O sistema mostra como cada item estava na retirada e destaca as **avarias novas**.
- O documento final sai no mesmo formato do modelo, com fotos, local e botão "Imprimir / salvar PDF". A lista mostra o local de cada vistoria com link para o mapa.
- Se a providência for "Encaminhar à manutenção" e o veículo for da frota, o sistema abre uma OS automaticamente.
