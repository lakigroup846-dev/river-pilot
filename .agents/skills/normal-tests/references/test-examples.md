# Примеры: слабые и сильные тесты

Примеры на Python/pytest; принципы переносимы на другие стеки. Главное — тест проверяет требование через публичный контракт, имеет независимый оракул и умеет падать.

## 1. Публичный контракт вместо реализации

Требование: `parse_duration("90s")` возвращает 90 секунд; на пустой строке — ошибка.

Слабый тест (привязан к внутренностям и подгоняет ожидание под вывод):

```python
def test_parse_internal():
    p = Parser()
    assert p._tokens("90s") == ["90", "s"]        # приватный метод
    assert repr(p.parse("90s")) == "Duration(90)"  # структура, а не контракт
```

Сильный тест (наблюдаемое поведение):

```python
def test_parse_duration_returns_seconds():
    assert parse_duration("90s") == 90

def test_parse_duration_rejects_empty_input():
    with pytest.raises(ValueError, match="empty"):
        parse_duration("")
```

## 2. Один тест — одно требование и трассировка

Слабый тест (смешаны happy path, граница и ошибка; непонятно, что именно сломалось):

```python
def test_parse_everything():
    assert parse_duration("90s") == 90
    assert parse_duration("0s") == 0
    assert parse_duration("") is None
```

Сильные тесты и трассировка:

| Требование | Наблюдаемый пример | Test ID |
|---|---|---|
| Поддержка секунд | `"90s"` → 90 | `test_parse_duration_returns_seconds` |
| Нулевая длительность | `"0s"` → 0 | `test_parse_duration_accepts_zero` |
| Пустой ввод отклоняется | `""` → `ValueError` | `test_parse_duration_rejects_empty_input` |

Минимум happy/boundary/error — не достаточность: для рисковых требований добавь идемпотентность, переходы состояний, совместимость, безопасность и т. п. Неприменимое обоснуй в отчёте.

## 3. Тавтология и мок собственного кода

Слабый тест (не может упасть по существу):

```python
def test_update_user(mocker):
    repo = mocker.patch("app.repo.save")
    repo.return_value = True
    assert update_user("u1", name="A") is True   # проверяет мок, а не код
    repo.assert_called_once()                    # проверяет вызов, не результат
```

Сильнее — мок только на внешней границе (БД), SUT остаётся реальным, проверяем данные и результат:

```python
def test_update_user_persists_new_name(fake_repo):
    update_user("u1", name="A", repo=fake_repo)
    assert fake_repo.get("u1").name == "A"
```

Если мок неизбежен, проверяй **содержимое** эффекта, а не факт вызова. В отчёте перечисли мок, границу и причину; expected не выводи из `return_value`.

## 4. Обязательный минимум

Для требования «добавление позиции в корзину»:

```python
def test_add_item_updates_total():                 # happy path
    cart = Cart()
    cart.add("apple", price=10, qty=2)
    assert cart.total() == 20

def test_add_item_rejects_zero_qty():               # отказ
    with pytest.raises(ValueError):
        Cart().add("apple", price=10, qty=0)

def test_empty_cart_total_is_zero():                # граница
    assert Cart().total() == 0
```

## 5. Валидный RED, bootstrap и чистый рефакторинг

Баг: `parse_duration("1m")` возвращает 1 вместо 60. Регрессионный тест до исправления:

```python
def test_parse_duration_minutes():
    assert parse_duration("1m") == 60
```

Валидный RED на неизменённом baseline:

```text
$ pytest tests/test_duration.py::test_parse_duration_minutes -v
collected 1 item
tests/test_duration.py::test_parse_duration_minutes FAILED
E       assert 1 == 60
1 failed, 1 collected in 0.03s
exit code 1
```

После исправления кода (тест не менялся) — GREEN с counts и списком ID:

```text
$ pytest tests/test_duration.py::test_parse_duration_minutes -v
collected 1 item
tests/test_duration.py::test_parse_duration_minutes PASSED
1 passed, 1 collected in 0.02s
exit code 0
```

Невалидный RED (не принимается):

```text
$ pytest tests/test_duration.py -v
ModuleNotFoundError: No module named 'duration'
exit code 4        # import/config/collection error — не RED
```

Правила для исключений:

- **Bootstrap нового API:** если символа ещё нет, сначала минимальный стаб, затем тест падает на assertion требования; либо утверждение помечается `NOT VERIFIED`.
- **Чистый рефакторинг:** RED не требуется. Один и тот же неизменённый набор тестов даёт PASS до и после.
- **Тест прошёл до изменения:** это не доказательство нового поведения — перепиши тест.

## 6. GREEN и discovery

Слабый признак GREEN (ничего не запущено, но exit code 0):

```text
$ pytest tests/test_new_checks.py -q
OK
exit code 0
```

Сильный отчёт:

```text
$ pytest tests/test_fee.py -v
collected 4 items
tests/test_fee.py::test_fee_simple PASSED
tests/test_fee.py::test_fee_max_rate PASSED
tests/test_fee.py::test_fee_rejects_invalid PASSED
tests/test_fee.py::test_fee_fractional_cent PASSED
4 passed, 4 collected in 0.02s
exit code 0
```

Сверь число найденных тестов с ожидаемым, перечисли ID новых тестов и приложи резолвнутую конфигурацию discovery/исключений. 0 tests, неизвестный deselect или неожиданный skip — не GREEN.

## 7. Независимый оракул и fixtures

Слабый тест (expected вычисляет та же функция/формула, что и SUT):

```python
def test_rounding_tautology():
    value = calculate_fee(101, 100)
    assert value == calculate_fee(101, 100)   # тавтология
```

Сильный тест (known answer из требования, известное происхождение fixture):

```python
# Требование: комиссия 1.01% от 101 цента округляется вверх до 2 центов.
# Fixture: (101, 100) — синтетический пример из контракта, вручную.
def test_fee_fractional_cent_rounds_up():
    assert calculate_fee(101, 100) == 2
```

Не регенерируй snapshot под текущий вывод. Если оракул не установлен независимо — `[HYPOTHESIS]`/`NOT VERIFIED`. Ревьюер по возможности пробует другое значение.

## 8. Negative control: FAIL → PASS на том же наборе

1. Возьми исправленный production-код и внеси одну мутацию (верни баг в `calculate_fee`). Тестовый файл не меняется.
2. Запусти тот же набор и покажи конкретный test ID:

```text
$ pytest tests/test_fee.py::test_fee_fractional_cent_rounds_up -v
collected 1 item
tests/test_fee.py::test_fee_fractional_cent_rounds_up FAILED
E       assert 1 == 2
1 failed, 1 collected in 0.02s
exit code 1
```

3. Восстанови production-код и повтори:

```text
$ pytest tests/test_fee.py -v
4 passed, 4 collected in 0.02s
exit code 0
```

В отчёте: test ID, мутированное требование, сигнатура FAIL, exit code, PASS после восстановления. Нельзя ломать тест/expected/конфиг runner и нельзя распространять FAIL одного теста на остальные, оставшиеся PASS. Если негативный контроль не выполнялся — `[NOT-RUN]`/`NOT VERIFIED`.

## 9. Моки только на границах

Слабый тест (mock заменяет собственный домен и сам возвращает expected):

```python
def test_checkout(mocker):
    mocker.patch("app.checkout.calculate_tax", return_value=10)
    assert checkout(cart) == 110   # проверили мок, а не расчёт налога
```

Сильный тест (реальный SUT, мок только внешней платёжной границы):

```python
def test_checkout_charges_total(fake_payment_gateway):
    receipt = checkout(cart, payment=fake_payment_gateway)
    assert fake_payment_gateway.charged == receipt.total
    assert receipt.total == 110   # сумма из независимого расчёта требования
```

Для адаптера нужна хотя бы одна проверка контракта против реальной границы или проверенного эквивалента; её невозможность — `[NOT-RUN]` с ограничением вывода.

## 10. Изоляция от реального окружения

Слабый тест (subprocess наследует реальный `HOME` и пишет в реальные логи):

```python
def test_cli_writes_log():
    subprocess.run([sys.executable, "cli.py", "--log"], check=True)
    assert (Path.home() / ".app" / "events.jsonl").exists()  # реальный HOME!
```

Сильный тест (временный каталог, явный env дочернего процесса, проверка содержимого):

```python
import hashlib, os, subprocess, sys
from pathlib import Path

def digest(path: Path):
    return hashlib.sha256(path.read_bytes()).hexdigest() if path.exists() else None

def test_cli_writes_log(tmp_path):
    fake_home = tmp_path / "home"
    fake_home.mkdir()
    real_log = Path.home() / ".app" / "events.jsonl"
    before = digest(real_log)

    env = os.environ.copy()
    env["HOME"] = str(fake_home)
    env["USERPROFILE"] = str(fake_home)
    env["XDG_STATE_HOME"] = str(tmp_path / "state")
    subprocess.run([sys.executable, "cli.py", "--log"], check=True, env=env)

    assert (fake_home / ".app" / "events.jsonl").exists()
    assert digest(real_log) == before  # подтверждение изоляции фактом
```

Проверка только mtime/размера слабее: содержимое может измениться без изменения размера. При риске записи фиксируй содержимое/метаданные; symlink и absolute-path проверяй по риску. Без разрешения не используй реальные credentials, сеть и продакшн-данные; секреты не попадают в evidence.

## 11. Детерминизм и coverage

Слабый детерминизм: зависит от текущей даты/сети/порядка тестов.

```python
def test_report_date():
    assert build_report().date == "2026-12-25"  # упадёт завтра
```

Сильный вариант: время передаётся зависимостью или фиксируется seed/locale/timezone.

```python
def test_report_uses_given_date():
    report = build_report(now=date(2026, 12, 25))
    assert report.date == date(2026, 12, 25)
```

Coverage — навигация, а не цель. Не добавляй `test_function_exists()` без проверок ради 100%. Найди непокрытую ветку (`if not items: ...`), покрой её осмысленным assert и помни: 100% строк не означают, что тест упадёт при регрессии.
