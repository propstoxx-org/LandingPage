import "./PropertiesLoading.css";

export default function PropertiesLoading({ count = 6 }: { count?: number }) {
  return (
    <div role="status">
      <span className="pl-sr">Loading properties...</span>
      <div className="pl-grid" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="pl-card" style={{ animationDelay: `${i * 0.1}s` }}>
            <div className="pl-block pl-photo" />
            <div className="pl-body">
              <div className="pl-block" style={{ width: "45%", height: 20 }} />
              <div className="pl-block" style={{ width: "80%" }} />
              <div className="pl-block" style={{ width: "60%" }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}