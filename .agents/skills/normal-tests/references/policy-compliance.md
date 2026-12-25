# Соответствие политике normal-tests (15 пунктов)

Таблица показывает, где каждый пункт `policy/normal-tests.md` отражён в скилле `skills/normal-tests/`.

| № | Пункт политики | Где в скилле | Чем подтверждается |
|---|---|---|---|
| 1 | Применение и acceptance gate; текст политики — не блокировка | `SKILL.md` §1; `references/report-template.md`; `references/test-review-checklist.md` §1 | Передача baseline/final SHA, diff, списка моков и evidence-записи; `NOT VERIFIED`/`[NOT-RUN]` при пропуске; явное отсутствие механического гейта |
| 2 | Требование раньше кода; трассировка требование → test ID → evidence; минимум не достаточен | `SKILL.md` §2; `references/test-review-checklist.md` §2; `references/test-examples.md` §1–4 | Таблица трассировки; один поведенческий сценарий на тест; N/A обоснованы; рисковые NFR добавлены |
| 3 | Валидный RED; baseline, test ID, причина, traceback; bootstrap и pure refactor | `SKILL.md` §3; `references/test-examples.md` §5; checklist §3 | RED принимается только после assertion требования; import/collection/config error отклоняются; refactor — PASS до/после; новый API — bootstrap + поведенческий RED |
| 4 | GREEN с проверкой discovery; counts, список ID, 0 tests/skip — не GREEN | `SKILL.md` §4; `references/test-examples.md` §6; checklist §4 | Verbose-отчёт с collected/executed и списком ID; сверка с ожидаемым числом; явный выбор тестов/конфиг discovery |
| 5 | Независимый оракул; происхождение fixtures; запрет snapshot-регенерации | `SKILL.md` §5; `references/test-examples.md` §7; checklist §5 | Ручной known answer/инвариант/эталон; происхождение fixture; без оракула — `[HYPOTHESIS]`/`NOT VERIFIED` |
| 6 | Test Protection по смыслу, а не по синтаксису; процедура изменения требования | `SKILL.md` §6; checklist §6 | Запрет ослабления expected, допусков, snapshots, фильтров, конфига runner; старая/новая формулировка, автор, diff oracle, новый negative control |
| 7 | Negative control: тот же неизменённый набор, production-only мутация, привязка к test ID | `SKILL.md` §7; `references/test-examples.md` §8; checklist §7 | FAIL→PASS на одном файле тестов и одной мутации production-кода; FAIL других тестов не распространяется; иначе `NOT VERIFIED` |
| 8 | Scope прогона: behaviour-тесты + suite/пакеты/consumers; `[NOT-RUN]` при неполном | `SKILL.md` §8; checklist §8 | Состав GREEN и обоснование меньшего набора до запуска; `[NOT-RUN]` с причиной и последствиями; повтор на финальном SHA |
| 9 | Моки/fakes на границах; SUT остаётся реальным; список моков | `SKILL.md` §9; `references/test-examples.md` §9; checklist §9 | Перечень mock/fake, границы и причины; expected не из `return_value`; проверка контракта адаптера против реальной границы |
| 10 | Skip/xfail, retry, flaky, quarantine | `SKILL.md` §10; checklist §10 | Исходный FAIL и число попыток в отчёте; запрет retry до PASS; quarantine с issue/сроком; flaky не в GREEN |
| 11 | Изоляция, внешние ресурсы, разрешения, секреты | `SKILL.md` §11; `references/test-examples.md` §10; checklist §11 | Явный subprocess `env`; временные каталоги; before/after содержимого; network/credentials выключены по умолчанию; реальные данные с разрешением; секреты не в evidence |
| 12 | Coverage — навигация, а не доказательство | `SKILL.md` §12; `references/test-examples.md` §11; checklist §12 | Порог — нижняя граница; 100% не гарантия; объяснение непокрытых новых ветвей; нет пустых тестов |
| 13 | Маркеры привязаны к claim, ревизии и происхождению данных; чужой VERIFIED | `SKILL.md` §13; `references/evidence-markers.md`; checklist §13 | Маркер на конкретный claim; baseline/final SHA, data origin; REAL только вне SUT с разрешением/версией/hash; чужой VERIFIED — `[HYPOTHESIS]`/`[INFERRED]` |
| 14 | Обязательная компактная evidence-запись; привязка к ревизии; pipefail и полный вывод | `SKILL.md` §14; `references/report-template.md`; checklist §14 | Все поля шаблона; `N/A` с причиной вместо удаления; SHA, worktree, cwd, окружение, counts, exit status, test hash, полный лог |
| 15 | Независимая проверка: роли, что получает verifier, risk-triggered rerun | `SKILL.md` §15; checklist §15 | Исполнитель ≠ verifier; исходное требование, baseline SHA, полный diff, mocks, raw evidence; активное опровержение; rerun для high-risk или указание ограничения |

## Как закрыты 14 замечаний аудита

| № | Замечание аудита | Решение в политике (15 пунктов) | Отражение в скилле |
|---|---|---|---|
| 1 | Правила не имеют точки применения | §1: задача завершается передачей SHA/diff/evidence ревьюеру; пропуск — `NOT VERIFIED`/`[NOT-RUN]`; заявлено отсутствие механического гейта | `SKILL.md` §1, `report-template.md`, чек-лист §1 |
| 2 | Не определён валидный RED и baseline | §3: baseline SHA, test ID, причина, traceback; import/collection/config error — не RED; bootstrap для нового API; pure refactor — PASS до/после | `SKILL.md` §3, `test-examples.md` §5, чек-лист §3 |
| 3 | GREEN при нулевом discovery не отвергнут | §4: verbose counts и список ID, сверка с ожидаемым; 0 tests/collection error/неизвестный deselect/неожиданный skip — не GREEN | `SKILL.md` §4, `test-examples.md` §6, чек-лист §4 |
| 4 | Негативный контроль не привязан к test ID | §7: тот же неизменённый файл тестов, production-only мутация, конкретные test ID, FAIL→PASS; FAIL других не распространяется; минимум по стоимости | `SKILL.md` §7, `test-examples.md` §8, чек-лист §7 |
| 5 | Зависимый оракул и fixtures из SUT | §5: expected из требования, запрет той же функции/wrapper/snapshot-регенерации; происхождение fixture; без оракула — `[HYPOTHESIS]`/`NOT VERIFIED` | `SKILL.md` §5, `test-examples.md` §7, чек-лист §5 |
| 6 | Test Protection обходится без удаления assertions | §6: запрет по смыслу (expected, допуски, snapshot, фильтры, конфиг runner); согласованное изменение требования с diff и новым negative control | `SKILL.md` §6, чек-лист §6 |
| 7 | Автор сам выбирает удобный «релевантный» набор | §8: behaviour-тесты + стандартный suite/пакеты/consumers; обоснование до запуска; `[NOT-RUN]`; дефолт полного suite | `SKILL.md` §8, чек-лист §8 |
| 8 | Мок может заменять собственный код | §9: список mock/fake и границ; SUT остаётся реальным; expected не из `return_value`; проверка контракта адаптера | `SKILL.md` §9, `test-examples.md` §9, чек-лист §9 |
| 9 | Happy/boundary/error подменяет трассировку | §2: таблица требование → пример → test ID → evidence; три случая — минимум; рисковые NFR; N/A обоснованы | `SKILL.md` §2, чек-лист §2 |
| 10 | Flaky/skip/retry без безопасной процедуры | §10: все skip/retry/quarantine в отчёт с исходным FAIL и числом попыток; retry не PASS; quarantine с issue/сроком; flaky не в GREEN | `SKILL.md` §10, чек-лист §10 |
| 11 | Изоляция и REAL-данные не определены | §11: внешние ресурсы и network/credentials по умолчанию выключены; явный subprocess env; before/after; разрешение на реальные данные; секреты вне evidence | `SKILL.md` §11, `test-examples.md` §10, чек-лист §11 |
| 12 | Маркер относится к слишком широкому утверждению | §13: маркер на один claim, data origin, ревизия; REAL только вне SUT с разрешением/версией/hash/preprocessing/ограничениями; REAL не из SUT | `SKILL.md` §13, `evidence-markers.md`, чек-лист §13 |
| 13 | Exit/output оторваны от ревизии | §14: baseline/final SHA, worktree, dirty, команда и cwd, версии, seed, counts, полный вывод и exit; `pipefail`; test hash; повтор на финальном SHA | `SKILL.md` §14, `report-template.md`, чек-лист §14 |
| 14 | «Отдельный ревьюер» не перепроверяет | §15: разные роли; verifier получает требование, baseline SHA, полный diff, mocks, raw evidence; активное опровержение; risk-triggered rerun; иначе ограничение | `SKILL.md` §15, чек-лист §15 |

## Разрешённые противоречия и уточнения аудита

- **RED против рефакторинга:** §3 явно разводит bug fix/behavior change (RED обязателен), новый публичный API (bootstrap-стаб → поведенческий RED) и чистый рефакторинг (PASS до/после без искусственного RED).
- **Новая функциональность и upstream-требование FAIL каждого теста:** политика требует RED для нового поведения; существующие контрактные тесты, прошедшие до и после, считаются полезным regression baseline, а не бесполезными.
- **Чужой VERIFIED vs tool output:** §13 различает непосредственный вывод инструмента в текущем контексте/доверенный CI-артефакт и процитированный текст; второй понижается до `[HYPOTHESIS]`/`[INFERRED]`.
- **Изоляция при внешнем конкурентном изменении:** §11 требует контролируемый sandbox либо ограничение вывода, а не утверждение изоляции только по before/after.
- **Coverage:** §12 сохраняет навигационную роль и добавляет запрос объяснения непокрытых новых ветвей без обязательного процента.

## Не переносится буквально

- Событийные перехватчики до/после вызова инструментов, JSON-поля разрешений, агентные поля выбора модели, режима доступа и лимита шагов, установка в домашний каталог оболочки — протокол другой оболочки; в River Pilot нет эквивалентного события перехвата. Скилл — текстовые правила, он не блокирует `edit_file`/`write_file`/shell.
- Regex-детекторы синтетики и ослабления тестов — сигналы для ревью, а не доказательство и не автоматический gate.
- Числовые пороги уверенности и проверка «тест создан в этой сессии» через `git log` не используются как обязательный gate.

## Проверка отсутствия оболочко-специфичных терминов

Из каталога `skills/normal-tests/` не должны находиться названия событий и перехватчиков конкретных оболочек, полей режима разрешений и выбора модели, имён моделей, служебных каталогов и внутренних идентификаторов чужого протокола. Поиск выполняется по списку терминов из постановки задачи (команда и фактический вывод — в отчёте исполнителя); ожидаемый результат — пустой вывод и отсутствие совпадений. Проверку повторяют после любых правок скилла.
