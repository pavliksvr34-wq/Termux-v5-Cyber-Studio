# Cyber Studio Companion: проектный контекст

> Назначение: переносимый источник актуального контекста между аккаунтами Arena и рабочими сессиями. Перед изменением кода агент обязан прочитать этот файл и остальные документы в этой папке.

## Репозиторий и ветки
- Репозиторий: https://github.com/pavliksvr34-wq/Termux-v5-Cyber-Studio
- Рабочая ветка: `cyber-studio-native`.
- Ветка `main` неприкосновенна: не менять и не использовать для разработки Companion.
- Не выполнять push, merge, rebase или удаление веток без прямого разрешения владельца.
- Локальная рабочая копия на телефоне ранее находилась в `~/Termux-v5-Cyber-Studio-upload`.

## Цель продукта
Cyber Studio Companion это отдельное Android GUI-приложение для работы с уже установленным оригинальным Termux. Оно не должно становиться вторым Termux.

Оригинальный Termux с package ID `com.termux` остаётся единственным владельцем Linux runtime, HOME, PREFIX, APT, пакетов, shell, файлов и процессов. Companion предоставляет интерфейс для типовых сценариев: пакеты, скрипты, проекты, файлы, диагностика и отображение результатов.

Пользователь хочет выполнять обычные повседневные операции внутри Companion. Переход в Termux допустим только по явному действию пользователя для интерактивных TUI/REPL, долгих процессов, живого потока вывода и задач, требующих управления PTY.

## Архитектурные ограничения
- Не создавать собственный PREFIX, bootstrap, APT feed или Linux runtime.
- Не встраивать TerminalView и не требовать Shizuku для доступа к Termux.
- Для коротких конечных команд использовать официальный Termux RUN_COMMAND с PendingIntent callback.
- RUN_COMMAND не является полноценным терминалом: нет гарантированного потокового вывода, управления существующим PTY и надёжной отмены процесса. Потерянный callback означает UNKNOWN, не повторять команду автоматически.
- Интерактивные и длительные задачи передавать в настоящий Termux только по явному действию.
- Не предоставлять WebView универсальный мост вида `runCommand(String)`. Только ID заранее определённого сценария и типизированные параметры; native registry сопоставляет сценарий с фиксированным executable и массивом аргументов.
- Не использовать `bash -c` как универсальный исполнитель. Для изменяющих состояние и разрушительных действий предусмотреть подтверждение в native UI.
- Live Playground с произвольным JS не должен иметь доступ к native bridge.
- SAF использовать только через URI, выбранные пользователем. URI не является POSIX-путём; нельзя предполагать прямой доступ к приватным файлам Termux.
- Shizuku может быть только необязательным средством для отдельных системных функций, но не базовой зависимостью.

## Идентификаторы приложений и миграционный риск
- Старый форк Termux: package ID `com.termux`, namespace `com.termux`, versionCode 118, targetSdk 28; ранее отмечался sharedUserId.
- Production Companion: `com.pavliksvr34.cyberstudio`.
- Sandbox Companion: `com.pavliksvr34.cyberstudio.test`.
- Namespace Companion: `com.pavliksvr34.cyberstudio.companion`.
- У старого форка и production Companion совпадает package ID, но различаются подпись/настройки sharedUserId и версия. Безопасность обновления не доказана.
- Не устанавливать production APK поверх старого форка. Не удалять старый Termux, не трогать его данные и keystore. Для тестов использовать только sandbox package ID.
- Не менять applicationId, sharedUserId, подписи или стратегию миграции без отдельного анализа и согласования.

## Среда владельца
- Устройство: TECNO CN7c, Android 16, ARM64.
- Termux 0.118.3.
- JDK 21.
- Gradle 9.9.4 установлен глобально, но для Companion с AGP 8.13.2 используется отдельный Gradle 8.13: `~/.local/gradle/gradle-8.13`.
- Android SDK: `~/Android/Sdk`; установлены платформы 34, 35, 36 и Build Tools 34.0.0, 35.0.0, 36.0.0.
- Termux AAPT2: `/data/data/com.termux/files/usr/bin/aapt2`.
- В `gradle.properties` проекта требуется `android.aapt2FromMavenOverride=/data/data/com.termux/files/usr/bin/aapt2`.
- Для сборки использовать `--no-daemon --max-workers=2`, поскольку Gradle daemon ранее аварийно завершался.

## Что уже реализовано по состоянию на 2026-12-14
- Создан отдельный Android Companion модуль в `native/companion-app/`.
- Есть production и sandbox flavors.
- Web UI собирается через React/Vite и поставляется локальными assets.
- Используются WebViewAssetLoader, локальная allowlist URL policy, CSP и запрет сетевого доступа приложения.
- Есть Termux package/version/permission checks и пользовательский запрос разрешения RUN_COMMAND.
- Есть интерфейсы/заглушки TermuxRunCommandClient, callback receiver, ScenarioRegistry и TaskRepository.
- Реальное выполнение RUN_COMMAND ещё не подключено. Connection check остаётся placeholder.
- Русская локализация добавлена, английская сохранена; определение языка Android/browser и русский fallback проверены.
- Успешно прошли: 28 тестов WebView URL policy; 71 проверка ru/en строк и locale fallback; source/manifest/resource checks.
- Sandbox APK успешно собран и установлен на телефон. Проверено, что русская UI отображается корректно.
- Последний известный sandbox APK: `app/build/outputs/apk/sandbox/debug/app-sandbox-debug.apk`.
- Последний известный SHA-256 APK: `f8ab7198bfdad7e66dddecdbb2eb762164d10b2432dcb59ef7c796fb62451243`.
- Package ID sandbox: `com.pavliksvr34.cyberstudio.test`; versionCode 1; versionName `0.1.0-test`.

## Источники и достоверность
Этот документ составлен из зафиксированного контекста предыдущих рабочих сессий. Он не заменяет проверку текущего кода и git history. Любые изменившиеся версии, SHA, тесты и статусы необходимо перепроверять в рабочей копии. Исторические четыре Stage 5 документа пока не найдены в этой ветке и должны быть добавлены без реконструкции по памяти.
