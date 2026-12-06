function detailsFor(data,client) {
  const protocol=data.protocol??'jp7',equation=data.equation||client?.equation;
  const keys=protocol==='jp7'?FOLDS:protocol==='jp3'?({male:['pectoral','abdominal','thigh'],female:['triceps','suprailiac','thigh']}[equation]||[]):[];
  const valid=n=>Number.isFinite(n)&&n>0;
  const folds=Object.fromEntries(keys.filter(k=>valid(data.folds?.[k])).map(k=>[k,data.folds[k]]));
  const bmi=valid(data.height)&&valid(data.weight)?data.weight/(data.height/100)**2:null;
  return {protocol:keys.length||null,folds,bmi:valid(bmi)?Number(bmi.toFixed(2)):null};
}
