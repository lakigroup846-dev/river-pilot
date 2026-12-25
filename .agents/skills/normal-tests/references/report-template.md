# Обязательная evidence-запись

Отчёт должен позволять проверить утверждение без пересказа со слов автора: ревизия, команда, окружение, exit code, counts, существенный вывод, negative control и границы доказательства. Поля не удаляются: неприменимое заполняется `N/A` с причиной, невыполненное — `[NOT-RUN]`/`NOT VERIFIED`.

```text
Change / requirement IDs:
Baseline SHA + final SHA + worktree + dirty state:
Requirement → public test ID → independent oracle:
RED command / observed test ID and signature / exit:
Final GREEN command / collected, executed, skipped / exit:
Negative control: production-only mutation / exact test IDs / FAIL→PASS evidence:
Project regression suite scope + unrun suites [NOT-RUN]:
Mocks and external boundaries:
Data origin: SYNTHETIC or REAL source/version/hash/permission:
Environment, full log locations and test-file hash/diff:
Independent reviewer / commands rerun / limitations:
Claim-level markers; never a blanket VERIFIED for the whole change:
```

## Как заполнять поля

| Поле | Что указывать | Если неприменимо/не выполнено |
|---|---|---|
| Change / requirement IDs | Задача/требование и список изменённых контрактов | — |
| Baseline + final SHA + worktree + dirty state | SHA неизменённого baseline и итогового кода; путь worktree; чистота diff | `N/A` с причиной для pure refactor без baseline-кода |
| Requirement → test ID → oracle | Трассировка требования к публичному test ID и источнику ожидания | N/A с причиной для требования без нового теста |
| RED command / test ID / signature / exit | Команда, найденный test ID, ожидаемая причина, фактический traceback/сигнатура, exit code | `[NOT-RUN]`/`NOT VERIFIED`; pure refactor — PASS до/после |
| Final GREEN / counts / exit | Команда, collected/executed/skipped, список новых ID, exit code | `[NOT-RUN]` с причиной |
| Negative control | production-only мутация, точные test ID, FAIL до и PASS после, команды и exit | `[NOT-RUN]`/`NOT VERIFIED` |
| Project scope + `[NOT-RUN]` | Новые/изменённые тесты, suite/пакеты/consumers; что не запускалось и почему | Каждый непройденный suite — отдельной строкой |
| Mocks and boundaries | Каждый mock/fake, заменяемая граница, причина, проверка контракта адаптера | `N/A`, если моков нет |
| Data origin | `SYNTHETIC` или `REAL`: источник, версия/путь, hash, permission, preprocessing, ограничения | `[NEEDS-REAL-DATA]` для внешнего утверждения без реальных данных |
| Environment / logs / test hash | ОС, версии runner и зависимостей, cwd, seed/locale/timezone, пути полных логов, hash/diff тестов | Указать ограничения, если лог сокращён |
| Reviewer / rerun / limitations | Роль verifier, какие команды перезапущены, что осталось ограничением | `NOT VERIFIED`/ограничение, если проверки не было |
| Claim-level markers | Маркер рядом с каждым конкретным утверждением | Не ставить общий `[VERIFIED]` на всю задачу |

## Требования к evidence

- Команда, exit code, counts и вывод — **фактические**, скопированные из запуска; не додумывай и не сокращай до «всё прошло».
- Для pipeline сохраняется статус тестируемого процесса (`pipefail` или эквивалент), а статус развёртки ожидаемого FAIL отделяется от статуса теста. Сокращения лога явно отмечаются и не удаляют failures/skips/counts.
- RED, GREEN и negative control связываются одним неизменённым test ID (hash или diff тестов). Все итоговые прогоны повторяются на финальном SHA.
- Указывай окружение, если оно влияет на результат (ОС, версия раннера, временный каталог, переменные изоляции, seed/locale/timezone).
- Для validation-утверждений указывай происхождение данных и его реальность; синтетика → `[VERIFIED-SYNTHETIC]`, для реального качества — `[NEEDS-REAL-DATA]`.
- Отрицательный результат и пропуски — часть отчёта. `[NOT-RUN]` лучше, чем выдуманный PASS. Идеальный score на малых, синтетических или self-authored данных — повод для adversarial review, а не доказательство.
