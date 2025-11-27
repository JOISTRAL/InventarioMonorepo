export default function KPI({label,value,band}:{label:string; value:React.ReactNode; band:'blue'|'green'|'orange'|'gray'}){
  return (
    <div className={`kpi kpi-${band}`}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
    </div>
  );
}
