export function integer(v,min=0){const n=Number(v);if(v===''||v==null||!Number.isSafeInteger(n)||n<min)throw Error('Summa yoki son noto‘g‘ri');return n}
export function payroll({base,hours,norm,bonus,deduction}){base=integer(base);hours=integer(hours);norm=integer(norm,1);bonus=integer(bonus);deduction=integer(deduction);return Math.max(0,integer(Math.round(base*hours/norm)+bonus)-deduction)}
export function net(amount,discount){return Math.max(0,integer(amount)-integer(discount))}
