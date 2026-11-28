class Question {
    constructor({ id, type, badge, prompt, code = '', points = 1 }) {
        Object.assign(this, { id, type, badge, prompt, code, points });
    }
    esc(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    wrap(i, body) {
        const code = this.code ? `<pre class="code-snippet">${this.esc(this.code)}</pre>` : '';
        return `<article class="question-card"><div class="question-header"><span>Питання №${i + 1} (${this.points} б.)</span><span>${this.badge}</span></div><p class="question-text">${this.prompt}</p>${code}<div>${body}</div></article>`;
    }
}

class ChoiceQuestion extends Question {
    constructor(d, type, badge) {
        super({ ...d, type, badge });
        this.options = d.options;
    }
    render(i) {
        const inputType = this.type === 'checkbox' ? 'checkbox' : 'radio';
        const html = Quiz.shuffle(this.options)
            .map((o) => `<label class="option-label"><input type="${inputType}" name="q_${this.id}" value="${this.esc(o)}"><span>${this.esc(o)}</span></label>`)
            .join('');
        return this.wrap(i, `<div class="options-list">${html}</div>`);
    }
}

class RadioQuestion extends ChoiceQuestion {
    constructor(d) { super(d, 'radio', 'Одна відповідь'); }
    check(ans) { return ans === this.options[0]; }
    correctText() { return this.options[0]; }
}

class CheckboxQuestion extends ChoiceQuestion {
    constructor(d) {
        super({ ...d, options: [...d.correct, ...d.wrong] }, 'checkbox', 'Кілька відповідей');
        this.correct = d.correct;
    }
    check(ans = []) { return ans.length === this.correct.length && this.correct.every((c) => ans.includes(c)); }
    correctText() { return this.correct.join(', '); }
}

class SelectQuestion extends Question {
    constructor(d) {
        super({ ...d, type: 'select', badge: 'Список' });
        this.options = d.options;
    }
    render(i) {
        const opts = Quiz.shuffle(this.options).map((o) => `<option value="${this.esc(o)}">${this.esc(o)}</option>`).join('');
        return this.wrap(i, `<select name="q_${this.id}"><option value="">-- Оберіть --</option>${opts}</select>`);
    }
    check(ans) { return ans === this.options[0]; }
    correctText() { return this.options[0]; }
}

class FillBlankQuestion extends Question {
    constructor(d) {
        super({ ...d, type: 'fill', badge: 'Пропуск' });
        Object.assign(this, { template: d.template, answers: d.answers });
    }
    render(i) {
        const inp = `<input type="text" class="blank-input" name="q_${this.id}" placeholder="відповідь...">`;
        return this.wrap(i, `<pre class="code-snippet">${this.esc(this.template).replace('{{blank}}', inp)}</pre>`);
    }
    check(ans = '') { return this.answers.some((a) => a.toLowerCase() === ans.trim().toLowerCase()); }
    correctText() { return this.answers[0]; }
}

class CodeQuestion extends Question {
    constructor(d) {
        super({ ...d, type: 'code', badge: d.badge || 'Введення тексту' });
        Object.assign(this, { testFn: d.testFn, example: d.example });
    }
    render(i) {
        return this.wrap(i, `<textarea class="code-editor" name="q_${this.id}" data-live-code="${this.id}" placeholder="Введіть відповідь..."></textarea><div class="live-hint" id="hint_${this.id}">Перевірка під час вводу...</div>`);
    }
    check(code = '') {
        try { return Boolean(this.testFn(code.trim())); } catch { return false; }
    }
    correctText() { return this.example; }
}

class DragDropQuestion extends Question {
    constructor(d) {
        super({ ...d, type: 'dnd', badge: 'Drag & Drop' });
        this.pairs = d.pairs;
    }
    render(i) {
        const terms = Quiz.shuffle(this.pairs).map((p, idx) => `<div class="dnd-item" draggable="true" id="dnd_${this.id}_${idx}" data-term="${this.esc(p.term)}">${this.esc(p.term)}</div>`).join('');
        const zones = Quiz.shuffle(this.pairs).map((p) => `<div class="dnd-row"><span class="dnd-target-label">${this.esc(p.def)}</span><div class="dnd-dropzone" data-qid="${this.id}" data-expected="${this.esc(p.term)}"></div></div>`).join('');
        return this.wrap(i, `<div class="dnd-wrapper"><div class="dnd-pool" data-pool="${this.id}">${terms}</div><div class="dnd-targets">${zones}</div></div>`);
    }
    check(m = {}) { return this.pairs.every((p) => m[p.term] === p.term); }
    correctText() { return this.pairs.map((p) => `${p.term} — ${p.def}`).join('; '); }
}

const BANK = {
    easy: [
        new RadioQuestion({ id: 'e1', prompt: 'Як звати головного героя серіалу «Менталіст»?', options: ['Патрік Джейн', 'Тереза Лісбон', 'Кімбол Чо', 'Вейн Рігсбі'] }),
        new RadioQuestion({ id: 'e2', prompt: 'Який символ залишав на місці злочину Кривавий Джон?', options: ['Усміхнений смайлик з крові', 'Чорну троянду', 'Карту таро', 'Срібну монету'] }),
        new CheckboxQuestion({ id: 'e3', prompt: 'Хто входив до початкової команди Лісбон у КБР?', correct: ['Патрік Джейн', 'Кімбол Чо', 'Вейн Рігсбі', 'Грейс Ван Пелт'], wrong: ['Шелдон Купер', 'Грегорі Хаус'] }),
        new SelectQuestion({ id: 'e4', prompt: 'Який напій найчастіше п’є Патрік Джейн?', options: ['Чай', 'Каву', 'Віскі', 'Енергетик'] }),
        new FillBlankQuestion({ id: 'e5', prompt: 'Заповніть пропуск (прізвище напарниці Джейна):', template: 'Старша агентка Тереза {{blank}}', answers: ['Лісбон', 'Lisbon'] }),
        new CodeQuestion({ id: 'e6', badge: 'Виправлення помилки', prompt: 'Виправте помилку в імені головного героя:', code: 'hero = "Пол Джейн";', testFn: (c) => /патрік\s+джейн|patrick\s+jane/i.test(c), example: 'hero = "Патрік Джейн";' }),
        new DragDropQuestion({ id: 'e7', prompt: 'Зіставте персонажа з його роллю:', pairs: [{ term: 'Патрік Джейн', def: 'Консультант-менталіст' }, { term: 'Тереза Лісбон', def: 'Керівниця команди' }, { term: 'Кімбол Чо', def: 'Стриманий детектив' }] }),
        new RadioQuestion({ id: 'e8', prompt: 'Яка диванна звичка є візитівкою Джейна в офісі?', options: ['Лежати на дивані', 'Грати в дартс', 'Читати газети', 'Збирати пазли'] }),
        new SelectQuestion({ id: 'e9', prompt: 'У якому штаті США відбуваються перші сезони серіалу?', options: ['Каліфорнія', 'Техас', 'Нью-Йорк', 'Аляска'] }),
        new FillBlankQuestion({ id: 'e10', prompt: 'Абревіатура бюро, де працювала команда Лісбон у ранніх сезонах:', template: 'Бюро розслідувань — {{blank}}', answers: ['КБР', 'CBI'] }),
        new CheckboxQuestion({ id: 'e11', prompt: 'Які риси характеризують Патріка Джейна?', correct: ['Спостережливість', 'Іронія', 'Хитрість'], wrong: ['Справжні надприродні здібності', 'Бюрократична педантичність'] }),
        new CodeQuestion({ id: 'e12', prompt: 'Напишіть ім’я доньки Патріка Джейна:', testFn: (c) => /шарлот|charlotte/i.test(c), example: 'Шарлот' }),
        new RadioQuestion({ id: 'e13', prompt: 'Ким Патрік Джейн працював до трагедії з родиною?', options: ['Шарлатаном-«екстрасенсом» на телебаченні', 'Судмедекспертом', 'Прокурором', 'Адвокатом'] }),
        new SelectQuestion({ id: 'e14', prompt: 'Який автомобіль найчастіше водить Патрік Джейн?', options: ['Старий Citroën DS', 'Чорний Dodge Charger', 'Жовте таксі', 'Мотоцикл'] }),
        new DragDropQuestion({ id: 'e15', prompt: 'Зіставте персонажів:', pairs: [{ term: 'Вейн Рігсбі', def: 'Агент команди КБР' }, { term: 'Грейс Ван Пелт', def: 'Аналітикиня / агентка' }, { term: 'Кривавий Джон', def: 'Серійний вбивця' }] })
    ],
    medium: [
        new RadioQuestion({ id: 'm1', prompt: 'Як звали дружину Патріка Джейна, яку вбив Кривавий Джон?', options: ['Анджела Раскін', 'Еріка Флінн', 'Крістіна Фрай', 'Джей Джей ЛаРош'] }),
        new CheckboxQuestion({ id: 'm2', prompt: 'Які елементи пов’язані з міфологією Кривавого Джона?', correct: ['Вірш «Тигр, тигр» Вільяма Блейка', 'Три крапки на руці', 'Червоний вельвет'], wrong: ['Білий кролик', 'Синій ключ'] }),
        new SelectQuestion({ id: 'm3', prompt: 'Хто в ранніх сезонах часто конфліктував із Джейном і Лісбон?', options: ['Джей Джей ЛаРош', 'Вейн Рігсбі', 'Грейс Ван Пелт', 'Кімбол Чо'] }),
        new FillBlankQuestion({ id: 'm4', prompt: 'Заповніть ім’я ворожки-медіума, яка мала роман із Джейном:', template: 'Крістіна {{blank}}', answers: ['Фрай', 'Frye'] }),
        new CodeQuestion({ id: 'm5', prompt: 'Напишіть прізвище агента Кімбола ...:', testFn: (c) => /чо|cho/i.test(c), example: 'Чо' }),
        new CodeQuestion({ id: 'm6', badge: 'Виправлення помилки', prompt: 'Виправте помилку в назві абревіатури бюро :', code: "КБМ", testFn: (c) => /кбр|cbi/i.test(c), example: 'agency = "КБР";' }),
        new DragDropQuestion({ id: 'm7', prompt: 'Зіставте персонажів другого плану:', pairs: [{ term: 'Джей Джей ЛаРош', def: 'Керівник з питань етики / дисципліни' }, { term: 'Крістіна Фрай', def: '«Медіум»' }, { term: 'Еріка Флінн', def: 'Хитра бізнесвумен / підозрювана' }] }),
        new RadioQuestion({ id: 'm8', prompt: 'Який улюблений жарт або трюк Джейна на допитах?', options: ['Гра в «орла чи решку» та гіпнотичні навіювання', 'Вмикання сирени в кімнаті', 'Виклик поліції штату', 'Перевірка детектора брехні'] }),
        new SelectQuestion({ id: 'm9', prompt: 'У якому місті базувався офіс КБР у серіалі?', options: ['Сакраменто', 'Чикаго', 'Бостон', 'Маямі'] }),
        new FillBlankQuestion({ id: 'm10', prompt: 'Прізвище агента Рігсбі англійською або українською:', template: 'Вейн {{blank}}', answers: ['Рігсбі', 'Rigsby'] }),
        new CheckboxQuestion({ id: 'm11', prompt: 'Які методи використовує Джейн у розслідуваннях?', correct: ['Холодне читання', 'Інсценування та пастки', 'Спостереження за мімікою'], wrong: ['Справжнє читання думок', 'Хакерський злом супутників'] }),
        new RadioQuestion({ id: 'm12', prompt: 'Що робить Джейн, коли йому потрібна тиша для роздумів?', options: ['Сідає в куток або лягає на диван', 'Вмикає гучну музику', 'Йде на пробіжку', 'П’є каву літрами'] }),
        new CodeQuestion({ id: 'm13', prompt: 'Напишіть ім’я героїні прізвище якої — Ван Пелт:', testFn: (c) => /грейс|grace/i.test(c), example: 'Грейс' }),
        new SelectQuestion({ id: 'm14', prompt: 'Яка головна мотивація Патріка Джейна протягом більшої частини серіалу?', options: ['Помста Кривавому Джону', 'Кар’єра директора бюро', 'Написання книги', 'Переїзд до Європи'] }),
        new DragDropQuestion({ id: 'm15', prompt: 'Зіставте пари:', pairs: [{ term: 'Анджела', def: 'Дружина Джейна' }, { term: 'Шарлот', def: 'Донька Джейна' }, { term: 'Лісбон', def: 'Напарниця Джейна' }] })
    ],
    hard: [
        new RadioQuestion({ id: 'h1', prompt: 'Хто виявився Кривавим Джоном у серіалі?', options: ['Томас Макаллістер', 'Гейл Бертрам', 'Рей Хафнер', 'Брет Стайлз'] }),
        new CheckboxQuestion({ id: 'h2', prompt: 'Які організації або структури фігурували у справах Кривавого Джона?', correct: ['«Візуалізація»', 'Таємне товариство «Блейк»', 'Корумповані силовики'], wrong: ['NASA', 'Інтерпол-кібервідділ'] }),
        new SelectQuestion({ id: 'h3', prompt: 'Куди переїжджають головні герої після сюжетної арки Кривавого Джона?', options: ['В Остін (Техас)', 'У Сіетл', 'У Денвер', 'У Фінікс'] }),
        new FillBlankQuestion({ id: 'h4', prompt: 'Заповніть пропуск (прізвище лідера культу «Візуалізація»):', template: 'Брет {{blank}}', answers: ['Стайлз', 'Stiles'] }),
        new CodeQuestion({ id: 'h5', badge: 'Виправлення помилки', prompt: 'Виправте ім’я справжнього Кривавого Джона:', code: 'redJohn = "Гейл Бертрам";', testFn: (c) => /макаллістер|mcallister|томас/i.test(c), example: 'redJohn = "Томас Макаллістер";' }),
        new CodeQuestion({ id: 'h6', prompt: 'Напишіть назву міста в Техасі, куди перебралася команда в останніх сезонах:', testFn: (c) => /остін|austin/i.test(c), example: 'Остін' }),
        new DragDropQuestion({ id: 'h7', prompt: 'Зіставте персонажів пізніших сезонів:', pairs: [{ term: 'Брет Стайлз', def: 'Лідер «Візуалізації»' }, { term: 'Маркус Пайк', def: 'Агент ФБР, кавалер Лісбон' }, { term: 'Денніс Ебботт', def: 'Керівник команди ФБР' }] }),
        new RadioQuestion({ id: 'h8', prompt: 'У якому відомстві починають працювати Джейн і Лісбон після закриття КБР?', options: ['ФБР', 'ЦРУ', 'МВС', 'НАБУ'] }),
        new SelectQuestion({ id: 'h9', prompt: 'Яка фірмова деталь одягу часто супроводжує Патріка Джейна?', options: ['Жилетка поверх сорочки без краватки', 'Шкіряний плащ', 'Костюм-трійка з метеликом', 'Спортивний худі'] }),
        new FillBlankQuestion({ id: 'h10', prompt: 'Прізвище керівника відділу ФБР, з яким співпрацюють Джейн і Лісбон:', template: 'Агент {{blank}}', answers: ['Ебботт', 'Abbott'] }),
        new CheckboxQuestion({ id: 'h11', prompt: 'Які важливі події відбуваються у фінальних сезонах серіалу?', correct: ['Розкриття особи Кривавого Джона', 'Розвиток стосунків Джейна і Лісбон', 'Перехід у ФБР'], wrong: ['Подорож у часі', 'Поява інопланетян'] }),
        new RadioQuestion({ id: 'h12', prompt: 'Чим запам’яталася фінальна сцена зустрічі Джейна з Кривавим Джоном?', options: ['Джейн прорахував реакцію Макаллістера й задушив його', 'Вони стали партнерами', 'Кривавий Джон втік на вертольоті', 'Справу закрили через брак доказів'] }),
        new CodeQuestion({ id: 'h13', prompt: 'Напишіть назву культу з серіалу (українською):', testFn: (c) => /візуалізація/i.test(c), example: 'Візуалізація' }),
        new SelectQuestion({ id: 'h14', prompt: 'Який тип особистості та підходу демонструє Кімбол Чо у діалогах?', options: ['Сухий, буквальний сарказм і спокій', 'Емоційні істерики', 'Постійне виправдовування', 'Надмірна балакучість'] }),
        new DragDropQuestion({ id: 'h15', prompt: 'Зіставте ключові поняття серіалу:', pairs: [{ term: 'Холодне читання', def: 'Психологічний прийом аналізу деталей' }, { term: 'КБР', def: 'Каліфорнійське бюро розслідувань' }, { term: 'Остін', def: 'Місто роботи в ФБР' }] })
    ]
};

class Quiz {
    constructor(bank) {
        Object.assign(this, { bank, questions: [], dnd: {}, user: null, difficulty: 'easy' });
    }
    static shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }
    start(user, difficulty) {
        Object.assign(this, { user, difficulty, dnd: {}, questions: Quiz.shuffle(this.bank[difficulty]).slice(0, 10) });
    }
    getAnswer(q, form) {
        if (q.type === 'radio') return form.querySelector(`input[name="q_${q.id}"]:checked`)?.value || '';
        if (q.type === 'checkbox') return [...form.querySelectorAll(`input[name="q_${q.id}"]:checked`)].map((el) => el.value);
        if (q.type === 'dnd') return this.dnd[q.id] || {};
        return form.elements[`q_${q.id}`]?.value || '';
    }
    finish(form) {
        let score = 0, maxScore = 0;
        const details = this.questions.map((q) => {
            maxScore += q.points;
            const raw = this.getAnswer(q, form);
            const isCorrect = q.check(raw);
            if (isCorrect) score += q.points;
            const shown = Array.isArray(raw) ? (raw.join(', ') || 'Не обрано')
                : typeof raw === 'object' ? (Object.entries(raw).map(([k, v]) => `${v} → ${k}`).join('; ') || 'Не перетягнуто')
                    : (raw.trim() || 'Без відповіді');
            return { q, isCorrect, shown };
        });
        const record = { name: this.user.name, group: this.user.group, difficulty: this.difficulty, score, maxScore, date: new Date().toLocaleString('uk-UA') };
        const history = JSON.parse(localStorage.getItem('quizHistory') || '[]');
        history.unshift(record);
        localStorage.setItem('quizHistory', JSON.stringify(history.slice(0, 10)));
        return { record, details };
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const quiz = new Quiz(BANK);
    const $ = (id) => document.getElementById(id);

    const renderHistory = () => {
        const list = JSON.parse(localStorage.getItem('quizHistory') || '[]');
        $('history-block').classList.toggle('hidden', !list.length);
        $('history-list').innerHTML = list.map((r) => `<li><span><strong>${r.name}</strong> (${r.group}, ${r.difficulty})</span><span><strong>${r.score}/${r.maxScore}</strong> • ${r.date}</span></li>`).join('');
    };

    const validate = () => {
        const name = $('userName').value.trim();
        const group = $('userGroup').value.trim().toUpperCase();
        $('userGroup').value = group;
        const nameOk = name.length >= 3;
        const groupOk = /^[А-ЯІЇЄҐA-Z]{2}-\d{2}$/.test(group);
        $('userName').classList.toggle('invalid', !nameOk);
        $('nameError').textContent = nameOk ? '' : 'Мін. 3 символи';
        $('userGroup').classList.toggle('invalid', !groupOk);
        $('groupError').textContent = groupOk ? '' : 'Формат: ТР-52';
        return nameOk && groupOk;
    };

    renderHistory();
    $('userName').addEventListener('input', validate);
    $('userGroup').addEventListener('input', validate);
    $('clear-history-btn').addEventListener('click', () => { localStorage.removeItem('quizHistory'); renderHistory(); });

    $('user-form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!validate()) return;
        quiz.start({ name: $('userName').value.trim(), group: $('userGroup').value.trim() }, $('difficulty').value);
        $('current-user-info').textContent = `${quiz.user.name} (${quiz.user.group}) — ${quiz.difficulty}`;
        $('questions-container').innerHTML = quiz.questions.map((q, i) => q.render(i)).join('');
        $('start-screen').classList.add('hidden');
        $('result-screen').classList.add('hidden');
        $('quiz-screen').classList.remove('hidden');
    });

    $('questions-container').addEventListener('input', (e) => {
        const area = e.target.closest('textarea[data-live-code]');
        if (!area) return;
        const q = quiz.questions.find((item) => item.id === area.dataset.liveCode);
        const ok = q.check(area.value);
        const hint = $(`hint_${q.id}`);
        hint.textContent = ok ? '✓ Підходить' : 'Перевірте відповідь...';
        hint.classList.toggle('valid-hint', ok);
    });

    $('questions-container').addEventListener('dragstart', (e) => {
        const item = e.target.closest('.dnd-item');
        if (item) e.dataTransfer.setData('text/plain', item.id);
    });

    $('questions-container').addEventListener('dragover', (e) => {
        if (e.target.closest('.dnd-dropzone, .dnd-pool')) e.preventDefault();
    });

    $('questions-container').addEventListener('drop', (e) => {
        const zone = e.target.closest('.dnd-dropzone, .dnd-pool');
        const el = $(e.dataTransfer.getData('text/plain'));
        if (!zone || !el) return;
        e.preventDefault();
        if (zone.classList.contains('dnd-dropzone')) {
            const qid = zone.dataset.qid;
            const pool = document.querySelector(`.dnd-pool[data-pool="${qid}"]`);
            if (zone.firstElementChild && pool) pool.appendChild(zone.firstElementChild);
            zone.appendChild(el);
            const map = {};
            document.querySelectorAll(`.dnd-dropzone[data-qid="${qid}"]`).forEach((z) => { map[z.dataset.expected] = z.querySelector('.dnd-item')?.dataset.term || null; });
            quiz.dnd[qid] = map;
        } else {
            zone.appendChild(el);
        }
    });

    $('quiz-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const { record, details } = quiz.finish(e.target);
        $('score-summary').innerHTML = `<div class="score-big">Балів: ${record.score} з ${record.maxScore}</div><div>${record.name} (${record.group})</div>`;
        $('detailed-review').innerHTML = details.map((d, i) => `<div class="review-item ${d.isCorrect ? 'correct' : 'incorrect'}"><strong>${i + 1}. ${d.q.prompt}</strong><div>Ваша відповідь: <code>${d.q.esc(d.shown)}</code></div>${!d.isCorrect ? `<div>Правильно: <code>${d.q.esc(d.q.correctText())}</code></div>` : '<div>✓ Вірно</div>'}</div>`).join('');
        $('quiz-screen').classList.add('hidden');
        $('result-screen').classList.remove('hidden');
    });

    $('restart-btn').addEventListener('click', () => {
        renderHistory();
        $('result-screen').classList.add('hidden');
        $('start-screen').classList.remove('hidden');
    });
});