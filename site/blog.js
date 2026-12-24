function mountBlog() {
  const posts = [
    { id: '001', title: '初步建立网站', text: '第一天，给自己搭了个博客。' }
  ];
  const host = document.querySelector('#terminal');
  const term = new Terminal({
    fontFamily: '"Cascadia Mono", Consolas, "SFMono-Regular", "Microsoft YaHei", "PingFang SC", monospace',
    fontSize: 18, lineHeight: 1.2,
    cursorStyle: 'bar', cursorInactiveStyle: 'bar',
    cursorBlink: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    theme: { background: '#0c0c0c', foreground: '#cccccc', cursor: '#eeeeee' },
    scrollback: 500
  });
  const fit = new FitAddon.FitAddon();
  term.loadAddon(fit);
  term.open(host);
  term.textarea.setAttribute('aria-label', '博客命令行，输入 help 查看命令');
  term.textarea.setAttribute('enterkeyhint', 'go');
  term.textarea.setAttribute('autocapitalize', 'off');

  // Soft keyboards can send edits without an Enter or Backspace keydown.
  term.textarea.addEventListener('beforeinput', event => {
    if (event.isComposing || !event.cancelable) return;
    if (event.inputType === 'deleteContentBackward' || event.inputType === 'insertLineBreak') {
      event.preventDefault();
      term.input(event.inputType === 'insertLineBreak' ? '\r' : '\x7f');
    }
  });

  function resize() {
    if (!host.clientWidth || !host.clientHeight) return;
    const size = Math.max(host.clientWidth < 500 ? 16 : 18, Math.min(24, Math.round(host.clientWidth / 60)));
    if (size !== term.options.fontSize) term.options.fontSize = size;
    fit.fit();
  }
  resize();
  new ResizeObserver(resize).observe(host);
  host.addEventListener('click', () => {
    if (!term.hasSelection()) term.focus();
  });

  const reader = document.querySelector('#output');
  const prompt = '> ';
  const label = post => post.id + '  ' + post.title;
  const list = () => posts.map(label).join('\r\n');
  const help = [
    'ls       列出文章',
    '001      阅读第 001 天',
    'clear    清屏',
    'help     查看命令'
  ].join('\r\n');
  let line = '', cursor = 0, draft = '';
  const history = [];
  let index = 0;

  // Only local blog commands are handled. Input never reaches a system shell.
  function submit() {
    const command = line.trim().toLowerCase();
    if (command && command !== history.at(-1)) history.push(command);
    index = history.length;
    line = draft = '';
    cursor = 0;
    if (command === 'clear' || command === 'cls') {
      reader.textContent = '';
      term.write('\x1b[2J\x1b[H\x1b[3J' + prompt);
      return;
    }
    const post = posts.find(p => p.id === command);
    let result;
    if (post) result = label(post) + '\r\n\r\n' + post.text;
    else if (command === 'ls' || command === 'dir') result = list();
    else if (command === 'help' || command === '?' || !command) result = help;
    else result = '未找到命令。输入 help 查看用法。';
    reader.textContent = result;
    term.write('\r\n' + result + '\r\n\r\n' + prompt);
  }

  // Commands use short, single-column ASCII tokens.
  function redraw() {
    const back = line.length - cursor;
    term.write('\r\x1b[2K' + prompt + line + (back ? '\x1b[' + back + 'D' : ''));
  }

  term.onData(data => {
    switch (data) {
      case '\r': case '\n': return submit();
      case '\x1b[A': case '\x1b[B':
        if (index === history.length) draft = line;
        index = Math.max(0, Math.min(history.length, index + (data.endsWith('A') ? -1 : 1)));
        line = history[index] ?? draft;
        cursor = line.length;
        break;
      case '\x1b[D': cursor = Math.max(0, cursor - 1); break;
      case '\x1b[C': cursor = Math.min(line.length, cursor + 1); break;
      case '\x1b[H': case '\x01': cursor = 0; break;
      case '\x1b[F': case '\x05': cursor = line.length; break;
      case '\x08': case '\x7f':
        if (cursor) {
          line = line.slice(0, cursor - 1) + line.slice(cursor);
          cursor--;
        }
        break;
      case '\x1b[3~': line = line.slice(0, cursor) + line.slice(cursor + 1); break;
      case '\x03': case '\x15': line = ''; cursor = 0; break;
      case '\x0c': term.write('\x1b[2J\x1b[H\x1b[3J'); break;
      default: {
        const text = data.normalize('NFKC');
        if (!/^[ -~]+$/.test(text) || line.length + text.length > Math.min(24, term.cols - 3)) return;
        line = line.slice(0, cursor) + text + line.slice(cursor);
        cursor += text.length;
      }
    }
    redraw();
  });

  // Article numbers are also tappable without adding controls to the screen.
  term.registerLinkProvider({
    provideLinks(y, done) {
      const row = term.buffer.active.getLine(y - 1)?.translateToString(true);
      const post = posts.find(p => row === label(p));
      if (!post) return done(undefined);
      done([{
        range: { start: { x: 1, y }, end: { x: 3, y } },
        text: post.id,
        activate() {
          if (line) return;
          term.scrollToBottom();
          line = post.id;
          term.write(line);
          submit();
        }
      }]);
    }
  });

  reader.textContent = list();
  term.write('AI 百日计划\r\n\r\n' + list() + '\r\n\r\n输入 help 查看命令\r\n' + prompt);
}
