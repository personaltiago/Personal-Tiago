'use strict';
// O que o professor faz no dia a dia e que é gravado na agenda, pelos formulários e botões REAIS da página. Dados FICTÍCIOS.
//   [nome, como chegava à conta até a 1.12.410, o que fazer na página, como reconhecer na agenda da conta]
//   'consulta' = só na consulta de 30 s; 'na hora' = a tela já avisava (fica aqui para provar que não mudou).
//   Cada grupo roda numa página própria, na ordem (retirar o atraso depende de ter marcado).
const {T} = require('../../sincronizacao-leve/comum.cjs');
const dia = n => new Date(Date.now() + n * 864e5 - 4 * 36e5).toISOString().slice(0, 10); // data em Cuiabá, o fuso do aparelho do teste
const mais1mes = d => { const [a, m, x] = d.split('-').map(Number), fim = new Date(Date.UTC(a, m + 1, 0)).getUTCDate(); return new Date(Date.UTC(a, m, Math.min(x, fim))).toISOString().slice(0, 10); };
const VENCE = dia(5), PROXIMO = mais1mes(VENCE), PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const aula = (id, i, n, time) => ({id, studentId: 's' + i, date: dia(n), time, duration: 60, type: 'Treino individual', location: '', lead: 15, repeat: 'none', repeatDays: [], notes: ''});
// Quatro alunos com mensalidade em dia, três aulas, um Pix antigo com comprovante e um PDF de treino importado.
const PREPARO = ["state.students.forEach(s=>Object.assign(s,{financeEnabled:true,startDate:'2026-08-01',dueDate:a.vence,monthlyValue:'240,00',paymentReminderDays:3}));Object.assign(state,{payments:[a.pix],lessons:a.aulas,financeReceiptLedger:[{hash:'h',transactionHash:'t',paymentId:'pgx'}],waitlist:[],financeExpenses:[]});state.students[0].trainingDocuments=[{id:'doc1',name:'Treino fictício.pdf'}];state.occurrenceStatus['l2|'+a.ontem]='cancelada'",
  {vence: VENCE, ontem: dia(-1), aulas: [aula('l1', 1, 1, '18:00'), aula('l2', 2, -1, '09:00'), aula('l3', 2, 2, '10:00')], pix: {id: 'pgx', studentId: 's3', studentName: 'Aluno Fictício 3', dueDate: dia(-25), paidAt: dia(-25) + 'T12:00:00.000Z', amount: '240,00', method: 'pix', settlesMonthlyFee: true, receipt: {payer: 'Pagador Fictício', paymentDate: dia(-25), transactionId: 'E123'}}}];
const botao = async (p, sid, nome) => { await p.evaluate(sid => { showScreen('finance'); setFinanceView(financeStatus(studentById(sid)).kind === 'overdue' ? 'overdue' : 'current'); }, sid); await p.locator(`.finance-card[data-student-id="${sid}"] button`, {hasText: nome}).first().click(); };
const pix = async (p, sid) => { // "Anexar comprovante", preenchido e conferido à mão, como num celular em que a leitura automática falhou
  await botao(p, sid, 'Anexar comprovante'); await p.setInputFiles('#receiptFile', {name: 'comprovante.png', mimeType: 'image/png', buffer: PNG}); await p.waitForFunction(() => !document.getElementById('receiptFields').disabled, null, {timeout: 9000});
  await p.fill('#receiptPayer', 'Pagador Fictício'); await p.fill('#receiptAmount', '240,00'); await p.fill('#receiptPaymentDate', dia(0)); for (const id of ['Payer', 'Amount', 'Date']) await p.check('#receiptConfirm' + id); await p.click('#receiptSubmit');
};
const al = (a, id) => a.students.find(s => s.id === id), quitou = (a, id) => a.payments.some(x => x.studentId === id && x.dueDate === VENCE) && al(a, id).dueDate === PROXIMO;
const aprovar = async p => { await p.evaluate(() => openStudentApprovals()); const c = p.locator('[data-registration-uid="novoaluno1"]'); await c.waitFor({timeout: 9000}); await c.locator('[data-registration-type]').selectOption('online'); await c.locator('[data-registration-approve]').click(); };
const ACOES = [
  ['Aula nova', 'consulta', p => p.evaluate(d => { openLesson('s3'); lessonDate.value = d; lessonTime.value = '07:00'; lessonForm.requestSubmit(); }, dia(6)), a => a.lessons.some(l => l.studentId === 's3' && l.date === dia(6))],
  ['Aula editada', 'consulta', p => p.evaluate(() => { openEditLesson('l1'); lessonTime.value = '21:00'; lessonForm.requestSubmit(); }), a => a.lessons.find(l => l.id === 'l1').time === '21:00'],
  ['Reposição pendente excluída', 'consulta', p => p.evaluate(d => deleteMakeupPending('l2', d), dia(-1)), a => a.dismissedMakeups?.['l2|' + dia(-1)] === true],
  ['Limites de atendimento', 'consulta', async p => { await p.evaluate(() => { showScreen('availability'); switchAvailabilityView('weekly'); availabilityLimitsSettings.open = true; }); await p.waitForTimeout(80); await p.evaluate(() => { availabilityUseLimits.checked = true; weeklyAvailabilityForm.requestSubmit(); }); }, a => a.availabilityMode === 'limits'],
  ['Horários só pelas aulas', 'consulta', p => p.evaluate(() => useAutomaticAvailability()), a => a.availabilityMode === 'automatic'],
  ['WhatsApp do aluno', 'consulta', p => p.evaluate(() => { openStudentProfile('s1'); openStudentPhoneEditor(); studentProfilePhone.value = '65911112222'; studentPhoneForm.requestSubmit(); }), a => al(a, 's1').phone === '65911112222'],
  ['Tipo do aluno', 'consulta', p => p.evaluate(() => { openStudentProfile('s2'); openStudentTypeEditor(); studentProfileType.value = 'presencial'; studentTypeForm.requestSubmit(); }), a => al(a, 's2').studentType === 'presencial'],
  ['Local do aluno', 'consulta', p => p.evaluate(() => { openStudentProfile('s2'); openStudentLocationEditor(); studentProfileLocation.value = 'Rua Fictícia, 10'; studentLocationForm.requestSubmit(); }), a => al(a, 's2').location === 'Rua Fictícia, 10'],
  ['Marcar pago', 'consulta', p => botao(p, 's0', 'Marcar pago'), a => quitou(a, 's0')],
  ['Marcar atraso', 'consulta', p => botao(p, 's1', 'Marcar atraso'), a => al(a, 's1').paymentOverdue === true && al(a, 's1').archived === true],
  ['Retirar atraso', 'consulta', p => botao(p, 's1', 'Retirar atraso'), a => al(a, 's1').paymentOverdue === false],
  ['Pix conferido', 'consulta', p => pix(p, 's2'), a => quitou(a, 's2') && a.financeReceiptLedger.length === 2],
  ['Dados do comprovante apagados', 'consulta', async p => { await p.evaluate(() => { showScreen('finance'); viewFinanceReceipt('pgx'); }); await p.click('#receiptDeleteDetails'); }, a => a.payments.some(x => x.id === 'pgx' && !x.receipt)],
  ['Lista de espera', 'na hora', p => p.evaluate(() => { openWaitlist(); openWaitlistEditor(); wlName.value = 'Pessoa Fictícia'; wlPhone.value = '(65) 98888-7777'; wlForm.requestSubmit(); }), a => a.waitlist.some(w => w.name === 'Pessoa Fictícia')],
  ['Cadastro por link aprovado', 'consulta', aprovar, a => a.students.some(s => s.firebaseUid === 'novoaluno1')],
  ['Endereço de instalação', 'consulta', p => p.evaluate(() => { openRegistrationLink('installation'); editInstallationLink(); installationUrlSetting.value = 'https://exemplo.invalid/app'; installationUrlSetting.form.requestSubmit(); }), a => a.installationLink?.url === 'https://exemplo.invalid/app'],
  ['Função do professor', 'na hora', p => p.evaluate(() => APTeacherFeatures.set('autoRest', false)), a => a.teacherFeatures?.autoRest === false],
  ['PDF de treino apagado', 'consulta', p => p.evaluate(() => writeWorkoutSourceDocumentRemoval('s0', 'doc1')), a => al(a, 's0').trainingDocuments.length === 0],
  ['Situação da aula', 'na hora', p => p.evaluate(d => setStatusBy('l3', d, 'cancelada'), dia(2)), a => a.occurrenceStatus['l3|' + dia(2)] === 'cancelada'],
  ['Cadastro completo do aluno', 'na hora', p => p.evaluate(() => { openEditStudent('s3'); studentPhone.value = '65922223333'; studentForm.requestSubmit(); }), a => al(a, 's3').phone === '65922223333'],
  ['Despesa nova', 'na hora', p => p.evaluate(() => { showScreen('finance'); frAdd.click(); frDescription.value = 'Aluguel fictício'; frAmount.value = '100,00'; frForm.requestSubmit(); }), a => a.financeExpenses.some(e => e.description === 'Aluguel fictício')],
  ['Carga da ficha', 'na hora', p => p.evaluate(() => { showScreen('workouts'); openWorkoutStudent('s3'); selectWorkoutPlan('p3'); openWorkoutDay('d30'); openWorkoutExerciseEditor('e300'); workoutExerciseLoad.value = '42'; workoutExerciseForm.requestSubmit(); }), a => a.workoutPlans.find(x => x.id === 'p3').days[0].exercises[0].load === '42']
];
// Cadastros recebidos por link: a página solta importa o Firebase da internet; aqui os três módulos são simulados (um cadastro à espera).
const FIREBASE = {
  app: 'export const getApps=()=>[],initializeApp=()=>({});',
  auth: "const a={currentUser:{uid:'" + T + "',getIdToken:()=>window.APaccounts.getPublicationToken()}};export const getAuth=()=>a,onAuthStateChanged=()=>()=>{},signInWithEmailAndPassword=async()=>({user:a.currentUser}),signOut=async()=>{};",
  firestore: "const u={novoaluno1:{uid:'novoaluno1',nome:'Cadastro Fictício',email:'ficticio@example.invalid',whatsapp:'65977776666',perfil:'aluno',professorId:'" + T + "',ativo:false}},d=id=>({id,exists:()=>!!u[id],data:()=>({...u[id]})});export const getFirestore=()=>({}),collection=()=>({}),where=()=>({}),query=()=>({}),orderBy=()=>({}),limit=()=>({}),doc=(b,c,id)=>({c,id}),serverTimestamp=()=>'agora',onSnapshot=()=>()=>{},getDocs=async()=>({docs:Object.keys(u).map(d)}),getDoc=async r=>d(r.id),updateDoc=async(r,...c)=>{if(typeof c[0]==='object')Object.assign(u[r.id],c[0]);else for(let i=0;i<c.length;i+=2)u[r.id][c[i]]=c[i+1]};"
};
const comCadastros = ctx => ctx.route('https://www.gstatic.com/firebasejs/**', r => { const m = /firebase-(app|auth|firestore)\.js$/.exec(r.request().url()); return m ? r.fulfill({contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}, body: FIREBASE[m[1]]}) : r.abort(); });
const GRUPOS = [['Aula nova', 'Aula editada', 'WhatsApp do aluno', 'Tipo do aluno', 'Local do aluno', 'Situação da aula'], ['Marcar pago', 'Marcar atraso', 'Retirar atraso', 'Pix conferido', 'Despesa nova'],
  ['Dados do comprovante apagados', 'PDF de treino apagado', 'Limites de atendimento', 'Horários só pelas aulas', 'Função do professor', 'Lista de espera'], ['Cadastro por link aprovado', 'Reposição pendente excluída', 'Endereço de instalação', 'Cadastro completo do aluno', 'Carga da ficha']].map(g => g.map(n => ACOES.find(a => a[0] === n)));
module.exports = {ACOES, GRUPOS, PREPARO, comCadastros, T, dia, VENCE, PROXIMO, botao, pix, al, quitou};
