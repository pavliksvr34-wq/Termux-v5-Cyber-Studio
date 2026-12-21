import type { QuizQuestion } from '../types';

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    question: 'Почему алгоритм Bzip2 (который использован в v5.b64) эффективнее gzip для текстового кода?',
    options: [
      'Он использует преобразование Барроуза-Уиллера (BWT), группируя схожие контексты перед Хаффманом',
      'Он сжимает только нечетные байты',
      'Он написан на ассемблере Android',
      'Он удаляет все пробелы автоматически'
    ],
    correctIndex: 0,
    explanation:
      'BWT переставляет символы исходного текста так, чтобы одинаковые буквы в схожих контекстах шли подряд, что дает потрясающее сжатие для исходного кода!',
    difficulty: 'Средний'
  },
  {
    id: 2,
    question: "Что означает флаг `cat >> ~/v5.b64 <<'EOF'` с одинарными кавычками вокруг EOF?",
    options: [
      'Shell выполняет все переменные $VAR внутри блока',
      'Одинарные кавычки предотвращают экранирование и подстановку $переменных в heredoc',
      'Команда удаляет файл перед записью',
      'Файл шифруется симметричным ключом'
    ],
    correctIndex: 1,
    explanation:
      'Кавычки вокруг маркерного слова `\'EOF\'` говорят оболочке bash воспринимать всё содержимое буквально без попыток подставить переменные окружения.',
    difficulty: 'Легкий'
  },
  {
    id: 3,
    question: 'Как в Termux получить доступ к графическим утилитам и сборке тяжелых проектов без root?',
    options: [
      'Использовать proot-distro (Debian/Ubuntu) и VNC/X11 сервер',
      'Перепрошить BIOS телефона',
      'Запустить команду format c:',
      'Termux не умеет компилировать C++'
    ],
    correctIndex: 0,
    explanation:
      'Утилита proot позволяет эмулировать chroot в пространстве пользователя Android без рут-прав, давая полноценное Linux-окружение!',
    difficulty: 'Хардкор'
  },
  {
    id: 4,
    question: 'Что за магические байты `31 41 59 26 53 59` присутствуют в блоке bzip2 файла v5.b64?',
    options: [
      'Случайный хэш SHA-1',
      'Первые 6 десятичных цифр числа Пи в ASCII (3.14159265359) в hex!',
      'Служебный ключ безопасности Android',
      'Сигнатура компилятора GCC'
    ],
    correctIndex: 1,
    explanation:
      'Создатель bzip2 Джулиан Сьюард выбрал цифры числа Пи: 0x31 0x41 0x59 0x26 0x53 0x59 (в ASCII: "1AY&SY") как маркер начала блока данных!',
    difficulty: 'Хардкор'
  }
];

export interface SprintTask {
  q: string;
  options: string[];
  correct: number;
}

export const SPRINT_TASKS: SprintTask[] = [
  {
    q: 'Декодировать base64 файл ~/v5.b64 без переноса строк в терминале Termux:',
    options: ['base64 -d ~/v5.b64', 'cat ~/v5.b64 | grep b64', 'rm -rf ~/v5.b64', 'touch v5.b64'],
    correct: 0
  },
  {
    q: 'Распаковать bzip2 архив с сохранением исходного файла (-k):',
    options: ['bzip2 -d -k v5.bz2', 'tar -xvf v5.bz2', 'gzip -9 v5.bz2', 'zip -u v5.bz2'],
    correct: 0
  },
  {
    q: 'Проверить открытые сетевые порты на Android/Termux:',
    options: ['ss -tulpn или netstat -tlpn', 'ping google.com', 'cat /dev/urandom', 'neofetch --port'],
    correct: 0
  },
  {
    q: 'Собрать проект React + Vite в единый standalone HTML:',
    options: ['vite build && vite-plugin-singlefile', 'npm start', 'node server.js', 'clang main.c'],
    correct: 0
  }
];
