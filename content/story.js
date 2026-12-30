// 삼남매 앱: ✏️ 식 세우기(서술형) 문제 만들기 + 채점 + 단계 올리기
// 처음에는 하나씩 따라 하고, 잘하면 도움을 조금씩 빼서 나중에는 혼자 식을 세워요.
//   1단계 구하는 것 → 셈 → 식 → 답   2단계 셈 → 식 → 답   3단계 식을 혼자 → 답 → 까닭
//   4단계 두 번 계산하는 이야기 시작   5단계 두 번 계산도 혼자 + 필요 없는 수 섞기
// 문제 = { kind, fmt:"story", lv, g, mode, q(이야기), ask(묻는 문장), stages:[{ aN,a,op,bN,b, goal, u, ans, r?, ru?, hint, why }] }
(function (root) {
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // 조사 붙이기: J("사탕", "을/를") → 사탕을
  const J = (w, pair) => {
    const [x, y] = pair.split("/"), c = String(w).charCodeAt(String(w).length - 1) - 0xac00;
    const jong = c >= 0 && c < 11172 ? c % 28 : 0;
    if (pair === "으로/로") return w + (jong && jong !== 8 ? x : y);
    return w + (jong ? x : y);
  };
  const NAMES = ["민준", "서아", "지호", "하윤", "도윤", "수아", "준우", "예린", "태오", "나은"];
  const two = () => shuffle(NAMES).slice(0, 2);
  const nm = n => J(n, "이/");            // 민준이 / 서아
  const THINGS = [["사탕", "개"], ["구슬", "개"], ["색종이", "장"], ["스티커", "장"], ["딱지", "장"], ["귤", "개"], ["연필", "자루"], ["블록", "개"], ["카드", "장"], ["초콜릿", "개"]];
  const PACKS = [["사탕", "개", "봉지"], ["귤", "개", "상자"], ["연필", "자루", "통"], ["쿠키", "개", "접시"], ["색종이", "장", "묶음"], ["달걀", "개", "판"], ["구슬", "개", "주머니"]];

  // 수 크기: 식 세우기에 집중하도록 계산은 쉬운 편으로
  const big = g => (g >= 4 ? ri(180, 860) : ri(35, 180));
  const small = (g, max) => (g >= 4 ? ri(45, Math.min(max, 390)) : ri(12, Math.min(max, 90)));
  const S = (aN, a, op, bN, b, goal, u, hint, why, more) => {
    const s = { aN, a, op, bN, b, goal, u, hint, why, ...(more || {}) };
    s.ans = op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : Math.floor(a / b);
    return s;
  };
  const WHY = {
    add: "두 수를 모두 합해야 하니까", more: "더 많은 만큼 늘려야 하니까", back: "없어지기 전으로 되돌려야 하니까",
    sub: "있던 것에서 줄어들었으니까", diff: "두 수가 얼마나 다른지 알아야 하니까", less: "더 적은 만큼 줄여야 하니까",
    mul: "같은 수가 여러 번 있으니까", times: "몇 배로 커지니까", share: "똑같이 나누어야 하니까", group: "같은 수씩 묶어야 하니까",
  };
  const HINT = {
    add: "두 가지를 한곳에 모으면 수가 커져요. 모두 모을 때는 어떤 셈일까요?",
    more: "'더 많다'는 말은 그만큼 늘어난다는 뜻이에요. 늘어날 때는 어떤 셈일까요?",
    back: "처음에는 지금보다 많았어요. 없어진 것을 다시 돌려놓으려면 어떤 셈일까요?",
    sub: "주거나 쓰거나 나가면 처음보다 수가 줄어들어요. 줄어들 때는 어떤 셈일까요?",
    diff: "큰 수와 작은 수가 얼마나 차이 나는지 물었어요. 차이를 알려면 어떤 셈일까요?",
    less: "'더 적다'는 말은 그만큼 줄어든다는 뜻이에요. 줄어들 때는 어떤 셈일까요?",
    mul: "같은 수를 여러 번 더하고 있어요. 한 번에 구하려면 어떤 셈일까요?",
    times: "'몇 배'라는 말이 있어요. 그 수를 몇 번 더한 것과 같아요. 어떤 셈일까요?",
    share: "여럿이 똑같이 가져요. 한 사람 몫을 알려면 어떤 셈일까요?",
    group: "같은 수씩 묶고 있어요. 몇 묶음인지 알려면 어떤 셈일까요?",
  };
  const st = (key, ...a) => S(...a.slice(0, 7), HINT[key], WHY[key], a[7]);
  const mulN = g => (g >= 4 ? [ri(12, 48), ri(11, 25)] : [ri(3, 24), ri(3, 9)]);
  const divN = g => (g >= 4 ? (b => [b * ri(5, 24), b])(ri(3, 12)) : (b => [b * ri(3, 9), b])(ri(3, 9)));

  // 이야기 한 가지 = () => { q, ask, stages }
  const T = {
    st_add: { label: "모두 더하기", ones: [
      g => { const [n, u] = pick(THINGS), p = nm(pick(NAMES)), a = big(g), b = small(g, 400);
        return { q: `${J(p, "은/는")} ${J(n, "을/를")} ${a}${u} 가지고 있었습니다. 오늘 ${J(b + u, "을/를")} 더 받았습니다.`, ask: `${p}가 가진 ${J(n, "은/는")} 모두 몇 ${u}일까요?`,
          stages: [st("add", `처음 ${n} 수`, a, "+", `더 받은 ${n} 수`, b, `모든 ${n} 수`, u)] }; },
      g => { const a = big(g), b = small(g, 400), w = pick([["동물원", "어른", "어린이"], ["도서관", "남자", "여자"], ["수영장", "어른", "어린이"]]);
        return { q: `${w[0]}에 ${J(w[1], "이/가")} ${a}명, ${J(w[2], "이/가")} ${b}명 있습니다.`, ask: `${w[0]}에 있는 사람은 모두 몇 명일까요?`,
          stages: [st("add", `${w[1]} 수`, a, "+", `${w[2]} 수`, b, "모든 사람 수", "명")] }; },
      g => { const p = nm(pick(NAMES)), a = big(g), b = small(g, 400);
        return { q: `${J(p, "은/는")} 줄넘기를 어제 ${a}번, 오늘 ${b}번 했습니다.`, ask: `어제와 오늘 한 줄넘기는 모두 몇 번일까요?`,
          stages: [st("add", "어제 한 줄넘기 수", a, "+", "오늘 한 줄넘기 수", b, "이틀 동안 한 줄넘기 수", "번")] }; },
    ] },
    st_more: { label: "'더 많은' 수 구하기", ones: [
      g => { const [x, y] = two().map(nm), [n, u] = pick(THINGS), a = big(g), b = small(g, 300);
        return { q: `${J(x, "은/는")} ${J(n, "을/를")} ${a}${u} 모았습니다. ${J(y, "은/는")} ${x}보다 ${b}${u} 더 많이 모았습니다.`, ask: `${y}가 모은 ${J(n, "은/는")} 몇 ${u}일까요?`,
          stages: [st("more", `${x}가 모은 ${n} 수`, a, "+", "더 많이 모은 수", b, `${y}가 모은 ${n} 수`, u)] }; },
      g => { const a = big(g), b = small(g, 300);
        return { q: `빨간색 끈의 길이는 ${a} cm입니다. 파란색 끈은 빨간색 끈보다 ${b} cm 더 깁니다.`, ask: "파란색 끈의 길이는 몇 cm일까요?",
          stages: [st("more", "빨간색 끈의 길이", a, "+", "더 긴 길이", b, "파란색 끈의 길이", " cm")] }; },
    ] },
    st_sub: { label: "남은 수 구하기", ones: [
      g => { const [n, u] = pick(THINGS), p = nm(pick(NAMES)), a = big(g), b = small(g, a - 10);
        return { q: `${J(p, "은/는")} ${J(n, "을/를")} ${a}${u} 가지고 있었습니다. 그중에서 ${J(b + u, "을/를")} 동생에게 주었습니다.`, ask: `남은 ${J(n, "은/는")} 몇 ${u}일까요?`,
          stages: [st("sub", `처음 ${n} 수`, a, "−", `동생에게 준 ${n} 수`, b, `남은 ${n} 수`, u)] }; },
      g => { const p = nm(pick(NAMES)), a = big(g), b = small(g, a - 10);
        return { q: `전체가 ${a}쪽인 동화책이 있습니다. ${J(p, "은/는")} 지금까지 ${b}쪽을 읽었습니다.`, ask: "책을 다 읽으려면 몇 쪽을 더 읽어야 할까요?",
          stages: [st("sub", "전체 쪽수", a, "−", "읽은 쪽수", b, "더 읽어야 하는 쪽수", "쪽")] }; },
      g => { const a = big(g), b = small(g, a - 10);
        return { q: `주차장에 자동차가 ${a}대 있었습니다. 잠시 뒤 ${b}대가 나갔습니다.`, ask: "주차장에 남은 자동차는 몇 대일까요?",
          stages: [st("sub", "처음 자동차 수", a, "−", "나간 자동차 수", b, "남은 자동차 수", "대")] }; },
    ] },
    st_diff: { label: "차이 구하기", ones: [
      g => { const [x, y] = two().map(nm), [n, u] = pick(THINGS), b = small(g, 300), a = b + ri(8, g >= 4 ? 280 : 60);
        return { q: `${J(x, "은/는")} ${J(n, "을/를")} ${a}${u}, ${J(y, "은/는")} ${b}${u} 가지고 있습니다.`, ask: `${J(x, "은/는")} ${y}보다 ${J(n, "을/를")} 몇 ${u} 더 많이 가지고 있을까요?`,
          stages: [st("diff", `${x}의 ${n} 수`, a, "−", `${y}의 ${n} 수`, b, `두 사람의 ${n} 수 차이`, u)] }; },
      g => { const b = small(g, 300), a = b + ri(8, g >= 4 ? 280 : 60), w = pick([["사과나무", "배나무", "그루", "과수원"], ["장미", "튤립", "송이", "꽃밭"], ["오리", "거위", "마리", "호수"]]);
        return { q: `${w[3]}에 ${J(w[0], "이/가")} ${a}${w[2]}, ${J(w[1], "이/가")} ${b}${w[2]} 있습니다.`, ask: `${J(w[0], "은/는")} ${w[1]}보다 몇 ${w[2]} 더 많을까요?`,
          stages: [st("diff", `${w[0]} 수`, a, "−", `${w[1]} 수`, b, `${J(w[0], "과/와")} ${w[1]} 수의 차이`, w[2])] }; },
    ] },
    st_less: { label: "'더 적은' 수 구하기", ones: [
      g => { const [x, y] = two().map(nm), [n, u] = pick(THINGS), a = big(g), b = small(g, Math.min(a - 10, 200));
        return { q: `${J(x, "은/는")} ${J(n, "을/를")} ${a}${u} 모았습니다. ${J(y, "은/는")} ${x}보다 ${b}${u} 더 적게 모았습니다.`, ask: `${y}가 모은 ${J(n, "은/는")} 몇 ${u}일까요?`,
          stages: [st("less", `${x}가 모은 ${n} 수`, a, "−", "더 적게 모은 수", b, `${y}가 모은 ${n} 수`, u)] }; },
      g => { const a = big(g), b = small(g, Math.min(a - 10, 200));
        return { q: `학교에서 도서관까지는 ${a} m입니다. 학교에서 공원까지는 도서관까지보다 ${b} m 더 가깝습니다.`, ask: "학교에서 공원까지는 몇 m일까요?",
          stages: [st("less", "도서관까지의 거리", a, "−", "더 가까운 거리", b, "공원까지의 거리", " m")] }; },
    ] },
    st_mul: { label: "몇씩 몇 묶음", ones: [
      g => { const [n, u, box] = pick(PACKS), [a, b] = mulN(g);
        return { q: `한 ${box}에 ${J(n, "이/가")} ${a}${u}씩 들어 있습니다. 이런 ${J(box, "이/가")} ${b}개 있습니다.`, ask: `${J(n, "은/는")} 모두 몇 ${u}일까요?`,
          stages: [st("mul", `한 ${box}의 ${n} 수`, a, "×", `${box} 수`, b, `모든 ${n} 수`, u)] }; },
      g => { const [a, b] = mulN(g);
        return { q: `한 줄에 의자를 ${a}개씩 놓았습니다. 모두 ${b}줄을 놓았습니다.`, ask: "놓은 의자는 모두 몇 개일까요?",
          stages: [st("mul", "한 줄의 의자 수", a, "×", "줄 수", b, "모든 의자 수", "개")] }; },
      g => { const p = nm(pick(NAMES)), [a, b] = mulN(g);
        return { q: `${J(p, "은/는")} 책을 하루에 ${a}쪽씩 읽습니다. ${b}일 동안 쉬지 않고 읽었습니다.`, ask: "읽은 책은 모두 몇 쪽일까요?",
          stages: [st("mul", "하루에 읽는 쪽수", a, "×", "읽은 날수", b, "모두 읽은 쪽수", "쪽")] }; },
    ] },
    st_times: { label: "몇 배 구하기", ones: [
      g => { const [x, y] = two().map(nm), [n, u] = pick(THINGS), a = g >= 4 ? ri(24, 140) : ri(6, 32), b = ri(2, 6);
        return { q: `${J(x, "은/는")} ${J(n, "을/를")} ${a}${u} 가지고 있습니다. ${J(y, "은/는")} ${x}의 ${b}배만큼 가지고 있습니다.`, ask: `${y}가 가진 ${J(n, "은/는")} 몇 ${u}일까요?`,
          stages: [st("times", `${x}의 ${n} 수`, a, "×", "몇 배인지 나타내는 수", b, `${y}의 ${n} 수`, u)] }; },
    ] },
    st_share: { label: "똑같이 나누어 주기", ones: [
      g => { const [n, u] = pick(THINGS), [a, b] = divN(g);
        return { q: `${n} ${J(a + u, "을/를")} 친구 ${b}명에게 똑같이 나누어 주려고 합니다.`, ask: `한 명에게 몇 ${u}씩 줄 수 있을까요?`,
          stages: [st("share", `전체 ${n} 수`, a, "÷", "친구 수", b, `한 명이 받는 ${n} 수`, u)] }; },
      g => { const [a, b] = divN(g);
        return { q: `길이가 ${a} cm인 끈을 똑같이 ${b}도막으로 잘랐습니다.`, ask: "한 도막의 길이는 몇 cm일까요?",
          stages: [st("share", "전체 끈의 길이", a, "÷", "도막 수", b, "한 도막의 길이", " cm")] }; },
    ] },
    st_group: { label: "몇 묶음인지 구하기", ones: [
      g => { const [n, u, box] = pick(PACKS), [a, b] = divN(g);
        return { q: `${n} ${J(a + u, "을/를")} 한 ${box}에 ${b}${u}씩 담으려고 합니다.`, ask: `${J(box, "은/는")} 모두 몇 개 필요할까요?`,
          stages: [st("group", `전체 ${n} 수`, a, "÷", `한 ${box}에 담는 ${n} 수`, b, `필요한 ${box} 수`, "개")] }; },
      g => { const [a, b] = divN(g);
        return { q: `학생 ${a}명이 한 모둠에 ${b}명씩 앉으려고 합니다.`, ask: "모둠은 모두 몇 개가 될까요?",
          stages: [st("group", "전체 학생 수", a, "÷", "한 모둠의 학생 수", b, "모둠 수", "개")] }; },
    ] },
    st_rem: { label: "나누고 남는 수", ones: [
      g => { const [n, u, box] = pick(PACKS), b = g >= 4 ? ri(12, 25) : ri(4, 9), c = g >= 4 ? ri(5, 18) : ri(3, 9), r = ri(1, b - 1), a = b * c + r;
        return { q: `${n} ${J(a + u, "을/를")} 한 ${box}에 ${b}${u}씩 담으려고 합니다.`, ask: `몇 ${box}까지 가득 담고, 몇 ${J(u, "이/가")} 남을까요?`,
          stages: [st("group", `전체 ${n} 수`, a, "÷", `한 ${box}에 담는 ${n} 수`, b, `가득 담은 ${box} 수와 남는 ${n} 수`, box, { r, ru: u })] }; },
    ] },
    st_back: { label: "처음 수 거꾸로 찾기", ones: [
      g => { const [n, u] = pick(THINGS), p = nm(pick(NAMES)), a = big(g), b = small(g, 300);
        return { q: `${J(p, "이/가")} 가지고 있던 ${n} 중에서 ${J(b + u, "을/를")} 친구에게 주었더니 ${J(a + u, "이/가")} 남았습니다.`, ask: `${p}가 처음에 가지고 있던 ${J(n, "은/는")} 몇 ${u}일까요?`,
          stages: [st("back", `남은 ${n} 수`, a, "+", `친구에게 준 ${n} 수`, b, `처음 ${n} 수`, u)] }; },
    ] },
    // ---------- 두 번 계산 ----------
    st2_addsub: { label: "두 번 계산: 모으고 빼기", two: true, ones: [
      g => { const [n, u] = pick(THINGS), [x, y] = two().map(nm), a = small(g, 300), b = small(g, 300), c = ri(10, Math.min(a + b - 5, g >= 4 ? 300 : 60));
        const s1 = st("add", `${x}의 ${n} 수`, a, "+", `${y}의 ${n} 수`, b, `두 사람이 모은 ${n} 수`, u);
        return { q: `${J(x, "은/는")} ${J(n, "을/를")} ${a}${u}, ${J(y, "은/는")} ${b}${u} 가져와서 한 상자에 모았습니다. 그중에서 ${J(c + u, "을/를")} 동생들에게 주었습니다.`, ask: `상자에 남은 ${J(n, "은/는")} 몇 ${u}일까요?`,
          stages: [s1, st("sub", `두 사람이 모은 ${n} 수`, s1.ans, "−", `동생들에게 준 ${n} 수`, c, `남은 ${n} 수`, u)] }; },
    ] },
    st2_muladd: { label: "두 번 계산: 곱하고 더하기", two: true, ones: [
      g => { const [n, u, box] = pick(PACKS), [a, b] = mulN(g), c = ri(3, 19);
        const s1 = st("mul", `한 ${box}의 ${n} 수`, a, "×", `${box} 수`, b, `${box}에 든 ${n} 수`, u);
        return { q: `한 ${box}에 ${J(n, "이/가")} ${a}${u}씩 들어 있습니다. 이런 ${J(box, "이/가")} ${b}개 있고, 따로 놓인 ${J(n, "이/가")} ${c}${u} 더 있습니다.`, ask: `${J(n, "은/는")} 모두 몇 ${u}일까요?`,
          stages: [s1, st("add", `${box}에 든 ${n} 수`, s1.ans, "+", `따로 놓인 ${n} 수`, c, `모든 ${n} 수`, u)] }; },
    ] },
    st2_mulsub: { label: "두 번 계산: 곱하고 빼기", two: true, ones: [
      g => { const p = nm(pick(NAMES)), [a, b] = mulN(g), left = ri(5, g >= 4 ? 90 : 40), tot = a * b + left;
        const s1 = st("mul", "하루에 읽은 쪽수", a, "×", "읽은 날수", b, "지금까지 읽은 쪽수", "쪽");
        return { q: `전체가 ${tot}쪽인 책이 있습니다. ${J(p, "은/는")} 하루에 ${a}쪽씩 ${b}일 동안 읽었습니다.`, ask: "아직 읽지 않은 쪽수는 몇 쪽일까요?",
          stages: [s1, st("sub", "전체 쪽수", tot, "−", "지금까지 읽은 쪽수", s1.ans, "아직 읽지 않은 쪽수", "쪽")] }; },
    ] },
    st2_adddiv: { label: "두 번 계산: 모으고 나누기", two: true, ones: [
      g => { const [n, u] = pick(THINGS), [t, k] = divN(g), a = ri(Math.max(1, Math.floor(t / 4)), Math.max(2, Math.floor(t * 3 / 4))), b = t - a, [x, y] = two().map(nm);
        const s1 = st("add", `${x}의 ${n} 수`, a, "+", `${y}의 ${n} 수`, b, `두 사람이 모은 ${n} 수`, u);
        return { q: `${J(x, "은/는")} ${J(n, "을/를")} ${a}${u}, ${J(y, "은/는")} ${b}${u} 가져왔습니다. 두 사람이 가져온 ${J(n, "을/를")} 모아서 친구 ${k}명에게 똑같이 나누어 주려고 합니다.`, ask: `한 명에게 몇 ${u}씩 줄 수 있을까요?`,
          stages: [s1, st("share", `두 사람이 모은 ${n} 수`, s1.ans, "÷", "친구 수", k, `한 명이 받는 ${n} 수`, u)] }; },
    ] },
  };
  const KINDS = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, { label: "✏️ " + v.label, two: !!v.two }]));
  const ONE = Object.keys(T).filter(k => !T[k].two), TWO = Object.keys(T).filter(k => T[k].two);
  const MAX = 5;
  const LV = {
    1: { name: "하나씩 따라 하기", tip: "구하는 것 → 셈 → 식 → 답을 차례로 해요" },
    2: { name: "셈 고르고 식 채우기", tip: "어떤 셈인지 고르고 식을 채워요" },
    3: { name: "식 혼자 세우기", tip: "식을 처음부터 혼자 써요" },
    4: { name: "두 번 계산하는 이야기", tip: "먼저 구할 것을 정하고 식을 두 번 세워요" },
    5: { name: "식 세우기 박사", tip: "두 번 계산도 혼자! 필요 없는 수도 섞여 있어요" },
  };
  const clampLv = lv => Math.max(1, Math.min(MAX, Number(lv) || 1));

  function make(kind, g, lv, mode, extra) {
    const d = pick(T[kind].ones)(Number(g) >= 4 ? 4 : 3);
    let q = d.q;
    if (extra) q = pick([`오늘은 ${ri(3, 28)}일입니다. `, `교실에는 창문이 ${ri(4, 8)}개 있습니다. `, `지금은 오후 ${ri(1, 6)}시입니다. `]) + q;
    return { kind, fmt: "story", lv: clampLv(lv), g: Number(g) >= 4 ? 4 : 3, mode, ...(extra ? { extra: true } : {}), q, ask: d.ask, stages: d.stages };
  }
  // 하루치: 이야기 종류가 골고루, 단계에 맞는 도움으로
  function makeSet(n, g, lv) {
    lv = clampLv(lv);
    const ones = shuffle(ONE.filter(k => (k !== "st_back" || lv >= 3) && (k !== "st_rem" || lv >= 2))), twos = shuffle(TWO), out = [];
    let i1 = 0, i2 = 0;
    for (let i = 0; i < n; i++) {
      const isTwo = lv === 4 ? i % 3 === 1 : lv === 5 ? i % 2 === 1 : false;
      const kind = isTwo ? twos[i2++ % twos.length] : ones[i1++ % ones.length];
      const mode = lv === 1 ? "guide" : lv === 2 || (lv === 4 && isTwo) ? "half" : "free";
      let p; for (let k = 0; k < 6; k++) { p = make(kind, g, lv, mode, lv === 5 && !isTwo); if (!out.some(o => o.q === p.q)) break; }
      out.push(p);
    }
    return out;
  }
  // 다시 풀기: 같은 종류·같은 도움, 새 이야기
  const fresh = p => { let n = p; for (let k = 0; k < 8; k++) { n = make(p.kind, p.g, p.lv, p.mode, p.extra); if (n.q !== p.q) break; } return n; };

  // 한 문제를 푸는 순서
  function steps(p) {
    const out = [], two = p.stages.length > 1;
    if (two) out.push({ t: "plan", s: 0 });
    p.stages.forEach((_, s) => {
      if (p.mode === "guide") out.push({ t: "ask", s }, { t: "op", s }, { t: "fill", s }, { t: "calc", s });
      else if (p.mode === "half") out.push({ t: "op", s }, { t: "fill", s }, { t: "calc", s });
      else out.push({ t: "eq", s }, { t: "calc", s });
    });
    if (p.mode === "free" && !two) out.push({ t: "why", s: 0 });
    return out;
  }
  const STEP = { ask: "구하는 것 찾기", plan: "먼저 구할 것 정하기", op: "어떤 셈인지 고르기", fill: "식 채우기", eq: "식 혼자 쓰기", calc: "계산하기", why: "까닭 말하기" };
  // 고르기 단계의 보기 (첫 번째가 정답, 화면에서 섞어요)
  function options(p, step) {
    const s = p.stages[step.s];
    if (step.t === "ask") return [s.goal, s.aN, s.bN];
    if (step.t === "plan") return [p.stages[0].goal, p.stages[1].goal, p.stages[0].bN];
    if (step.t === "why") {
      const group = w => ["add", "more", "back"].includes(w) ? "+" : ["sub", "diff", "less"].includes(w) ? "−" : ["mul", "times"].includes(w) ? "×" : "÷";
      const others = shuffle(["+", "−", "×", "÷"].filter(o => o !== s.op)).slice(0, 2).map(o => WHY[pick(Object.keys(WHY).filter(w => group(w) === o))]);
      return [s.why, ...others];
    }
    return [];
  }
  const clean = e => String(e || "").replace(/\s/g, "").replace(/-/g, "−").replace(/[*x]/g, "×").replace(/\//g, "÷").replace(/=.*$/, "");
  // 식 채점: "ok" 맞음 / "order" 순서가 바뀜 / "op" 셈이 다름 / "num" 수가 다름 / "form" 식이 아님
  function checkEq(s, e) {
    const m = clean(e).match(/^(\d+)([+−×÷])(\d+)$/);
    if (!m) return "form";
    const a = Number(m[1]), b = Number(m[3]), same = a === s.a && b === s.b, rev = a === s.b && b === s.a;
    if (!same && !rev) return "num";
    if (m[2] !== s.op) return "op";
    return same || s.op === "+" || s.op === "×" ? "ok" : "order";
  }
  const numOf = v => { const t = String(v ?? "").replace(/[,\s]/g, ""); return /^\d+$/.test(t) ? Number(t) : null; };
  const checkCalc = (s, inp) => (s.r ? numOf(inp.q) === s.ans && numOf(inp.r) === s.r : numOf(inp.v) === s.ans);
  const eqText = s => `${s.a} ${s.op} ${s.b}`;
  const ansText = s => (s.r ? `${s.ans}${s.u}, ${s.r}${s.ru}` : `${s.ans}${s.u}`);
  const resText = s => `${eqText(s)} = ${s.r ? `${s.ans} … ${s.r}` : s.ans}`;
  // 서술형 답안의 '풀이' 문장
  function solText(s) {
    const g = J(s.goal, "을/를");
    if (s.op === "+") return `${s.aN}에 ${J(s.bN, "을/를")} 더하면 ${g} 구할 수 있습니다.`;
    if (s.op === "−") return `${s.aN}에서 ${J(s.bN, "을/를")} 빼면 ${g} 구할 수 있습니다.`;
    if (s.op === "×") return `${s.aN}에 ${J(s.bN, "을/를")} 곱하면 ${g} 구할 수 있습니다.`;
    return `${J(s.aN, "을/를")} ${J(s.bN, "으로/로")} 나누면 ${g} 구할 수 있습니다.`;
  }

  // ---------- 비율 (설정: math_kinds 안의 "story:30") ----------
  const DEF_PCT = 30;
  const pctOf = kinds => { const t = (kinds || []).map(k => /^story:(\d+)$/.exec(k)).find(Boolean); return t ? Math.min(100, Number(t[1])) : DEF_PCT; };
  const countOf = (total, pct) => Math.round(total * pct / 100);
  // 연산 사이사이에 식 세우기를 고르게 끼우기
  function mix(ops, stories) {
    const out = [], n = ops.length + stories.length; let a = 0, b = 0;
    for (let i = 0; i < n; i++) (b < stories.length && (a >= ops.length || (b + 0.5) * n / stories.length <= i + 1)) ? out.push(stories[b++]) : out.push(ops[a++]);
    return out;
  }

  // ---------- 단계 올리기: 80% 이상을 3일 이어서 하면 한 단계 위로, 40% 아래가 2일 이어지면 한 단계 아래로 ----------
  const UP_DAYS = 3, DOWN_DAYS = 2, UP_AT = 0.8, DOWN_AT = 0.4;
  const startLv = g => (Number(g) >= 4 ? 2 : 1);
  function stateOf(tasks, g) {
    const last = (tasks || []).filter(t => t.subject === "math" && t.detail && t.detail.story).sort((a, b) => String(b.done_at || b.day).localeCompare(String(a.done_at || a.day)))[0];
    return last ? { lv: clampLv(last.detail.story.next), up: last.detail.story.up || 0, dn: last.detail.story.dn || 0 } : { lv: startLv(g), up: 0, dn: 0 };
  }
  function advance(state, lv, r, n) {
    lv = clampLv(lv);
    const keep = state && state.lv === lv, x = n ? r / n : 0;
    let up = x >= UP_AT ? (keep ? state.up : 0) + 1 : 0, dn = x < DOWN_AT ? (keep ? state.dn : 0) + 1 : 0, next = lv;
    if (up >= UP_DAYS && lv < MAX) { next = lv + 1; up = 0; }
    else if (dn >= DOWN_DAYS && lv > 1) { next = lv - 1; dn = 0; }
    return { lv, r, n, up: Math.min(up, UP_DAYS), dn: Math.min(dn, DOWN_DAYS), next };
  }

  root.SN_STORY = { KINDS, LV, STEP, MAX, UP_DAYS, make, makeSet, fresh, steps, options, checkEq, checkCalc, eqText, ansText, resText, solText, pctOf, countOf, mix, stateOf, advance, startLv, _T: T, _J: J };
})(typeof window !== "undefined" ? window : globalThis);
