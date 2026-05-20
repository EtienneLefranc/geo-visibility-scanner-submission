# Architecture et suite produit

Ce document accompagne le MVP du GEO Visibility Scanner. L'objectif n'est pas de décrire une plateforme idéale abstraite, mais d'expliquer les choix faits pour livrer vite, ce que ces choix permettent déjà, et ce que je changerais pour passer à une version production.

## Point de départ

Le cas d'usage est simple : une marque comme Nuxe veut comprendre pourquoi elle n'apparaît pas, ou pas assez, quand un utilisateur demande à ChatGPT ou Perplexity de recommander des soins visage.

Le produit doit donc répondre à trois questions :

1. Est-ce que la marque est citée par les IA ?
2. Si non, quels concurrents prennent la place ?
3. Quelles actions concrètes peuvent améliorer la situation ?

J'ai volontairement gardé le MVP centré sur ce fil. Il y a beaucoup de directions possibles dans le GEO, mais pour une première version le plus important est d'avoir une boucle complète : input marque, mesure, diagnostic, recommandations.

## Ce que fait le MVP

Le scan part du nom de marque, du site web et de concurrents optionnels. Le serveur récupère la homepage, en extrait les signaux principaux, puis demande à un modèle de structurer le positionnement : catégorie, audience, géographies, concurrents probables et alias de marque.

À partir de ce contexte, le système génère des prompts réalistes répartis en cinq familles :

- discovery
- comparison
- problem-solution
- geo-local
- long-tail

Chaque prompt est envoyé à plusieurs providers. Le MVP teste à la fois des modèles sans web, comme ChatGPT et Claude, et un moteur web-grounded avec Perplexity. Cette séparation est importante : les premiers donnent un signal sur ce que le modèle "sait" déjà, alors que Perplexity montre ce que la recherche web récente rend visible.

Les réponses sont ensuite analysées de manière structurée : mention de la marque, position dans la liste, concurrents cités, sentiment, extrait utile. Le dashboard affiche un score de visibilité, le détail par provider, les prompts où la marque échoue, les sources citées par Perplexity, un audit crawler, puis un plan d'action.

## Architecture actuelle

Le système est volontairement simple :

```mermaid
flowchart LR
  UI[Next.js UI] --> API[/api/scan/]
  API --> RUN[runScan]
  RUN --> CTX[Brand context]
  RUN --> PROMPTS[Prompt generation]
  RUN --> MODELS[OpenAI / Claude / Perplexity]
  RUN --> ANALYSIS[Structured analysis]
  RUN --> METRICS[Metrics]
  RUN --> INSIGHTS[Recommendations + action plan]
  RUN --> DB[(Supabase)]
```

Le scan est streamé en NDJSON depuis l'API Next.js. C'est plus simple qu'un WebSocket, compatible avec Vercel, et suffisant pour afficher progressivement le contexte, les prompts, les réponses et les résultats.

Supabase sert uniquement à rejouer des scans récents pendant la démo. Le schéma est volontairement denormalisé : une ligne `scans` contient les grands objets JSON du run. Pour un MVP, c'est le bon compromis. On évite de passer du temps sur un modèle relationnel complet avant d'avoir validé la forme du produit.

## Score et métriques

Le score de visibilité est volontairement lisible :

```text
Visibility Score =
  55% mention rate
  30% share of voice
  15% average position
```

Ce n'est pas une reproduction exacte des métriques du papier GEO d'Aggarwal et al. Le papier donne un cadre utile, mais certaines métriques sont trop lourdes à expliquer et à calculer proprement dans un MVP, notamment celles qui demandent une analyse fine des sources et du texte.

J'ai préféré un score qu'une équipe marketing peut comprendre rapidement : est-ce qu'on est cité, à quelle fréquence, et à quelle place par rapport aux concurrents.

## Optimisation des appels

Le brief mentionne explicitement un budget limité, donc l'architecture évite les appels inutiles.

Les optimisations mises en place :

- Analyse batchée : une seule extraction structurée analyse toutes les réponses d'un prompt.
- Insights batchés : recommandations et plan d'action sont générés ensemble, dans un seul appel.
- Cache mémoire : les appels internes et les réponses providers peuvent être réutilisés en dev ou en démo.
- Mode dev : moins de prompts par défaut, concurrency plus basse, et possibilité de tester seulement Claude + Perplexity.
- Modèles économiques : `gpt-4o-mini`, `claude-haiku-4-5`, `sonar`.
- Retry avec backoff pour absorber les rate limits.

Avec 10 prompts et 3 providers, le scan fait environ 30 appels de génération côté providers, puis une douzaine d'appels structurés internes. Sans batching, l'analyse seule ferait trois fois plus d'appels.

## Audit crawler

J'ai ajouté un audit technique léger parce que c'est un point souvent oublié : avant d'optimiser le contenu, il faut vérifier que les crawlers IA peuvent accéder au site.

Le scan vérifie :

- `robots.txt`
- `llms.txt`
- GPTBot
- ClaudeBot
- PerplexityBot
- Google-Extended
- d'autres user-agents IA ou dataset crawlers

Ce n'est pas encore un audit technique complet, mais c'est un bon signal de base. En production, je l'étendrais au crawl de pages clés, aux données structurées, aux liens sortants, à la présence de statistiques et à la lisibilité.

## Recommandations et plan d'action

La partie la plus importante du produit n'est pas le score. Le score sert surtout à rendre le problème visible. La valeur est dans la transformation des gaps en actions.

Le MVP produit donc deux niveaux :

- des recommandations priorisées, inspirées du papier GEO ;
- un plan d'action plus opérationnel : articles à écrire, angles, outlines, canaux à cibler.

Par exemple, si la marque est absente de plusieurs prompts de comparaison, le système propose des articles du type "meilleures alternatives", "guide d'achat", ou "comparatif par usage". Si Perplexity cite souvent certains domaines, ces domaines deviennent des cibles de PR ou de partenariats.

Pour Reddit, je ne proposerais pas d'automatisation de commentaires. C'est fragile légalement, mauvais pour la réputation, et probablement contraire aux règles de la plateforme. La bonne approche est une assistance humaine : identifier les subreddits et threads pertinents, préparer une réponse utile, et laisser la marque publier avec transparence.

## Ce que je changerais en production

La première limite du MVP est la stabilité des prompts. Aujourd'hui, ils sont générés à chaque scan. C'est pratique pour démarrer, mais insuffisant pour suivre une marque dans le temps. En production, chaque marque aurait une bibliothèque stable de prompts, validée par l'utilisateur, puis rejouée chaque semaine.

La deuxième limite est le score unique. ChatGPT/Claude et Perplexity ne mesurent pas la même chose. Je séparerais donc :

- un score "model memory", pour la présence dans les modèles sans web ;
- un score "retrieval", pour la présence dans les résultats web cités par les IA.

La troisième limite est la taille du scan. Un vrai client voudra plutôt 50 à 100 prompts, plusieurs runs par prompt, et plus de providers. Ça nécessite une queue de jobs, des webhooks de fin de scan et un stockage plus normalisé.

La quatrième évolution serait l'intégration de données marché :

- Google Search Console
- Google Trends ou DataForSEO
- Reddit / forums / Quora

Ces données permettraient de pondérer les prompts par importance business au lieu de les traiter tous de la même manière.

## Modèle de données cible

Le JSONB actuel est suffisant pour la démo. Pour une vraie version SaaS, je passerais à un modèle plus explicite :

```text
organizations
  brands
    scans
      prompt_runs
        model_responses
        analyses
      recommendations
      action_items
```

Les prompts auraient des IDs stables, les responses seraient historisées, et les recommandations pourraient devenir des tâches suivies dans le temps.

## Roadmap réaliste

### Court terme

- Auth et espaces client.
- Prompt library stable.
- Runs hebdomadaires.
- Split du score entre modèles sans web et moteurs web-grounded.
- Cache Redis pour éviter de repayer les mêmes appels.

### Moyen terme

- Crawl on-page sur 10 à 20 pages.
- Audit du contenu : statistiques, citations, schema.org, lisibilité.
- Import Google Search Console / Trends pour prioriser les prompts.
- Export des briefs vers Notion ou Google Docs.
- Meilleure intelligence des sources citées : quels domaines font vraiment autorité dans une catégorie.

### Plus long terme

- Google AI Overviews et Gemini.
- Benchmarks par catégorie.
- Alertes en cas de chute de visibilité.
- Boucle de production de contenu assistée, avec validation humaine.

## Limites assumées

Le résultat d'un scan reste un snapshot. Les réponses LLM varient, les modèles changent, et les scores doivent être lus comme des signaux directionnels plutôt que comme une vérité absolue.

Les modèles utilisés sont aussi des modèles économiques. C'est cohérent avec le budget du cas technique, mais une version payante devrait permettre de tester les modèles réellement utilisés par les clients finaux.

Enfin, les recommandations dépendent fortement du set de prompts. Avec 10 prompts, on obtient une bonne démonstration du mécanisme. Avec 50 ou 100 prompts, on obtiendrait un diagnostic beaucoup plus robuste.

## Conclusion

Le MVP livre l'essentiel : une marque entre son site, voit comment les IA parlent d'elle, comprend qui gagne à sa place, puis obtient des actions concrètes pour améliorer sa visibilité.

La suite naturelle n'est pas seulement de rajouter des providers. Le vrai produit est une boucle continue : mesurer, comprendre les gaps, produire ou placer le bon contenu, puis mesurer à nouveau.
