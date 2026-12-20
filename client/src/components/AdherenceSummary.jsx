import { useEffect, useState } from "react";
import { getAdherence } from "../api/client";

const DAY_OPTIONS = [7, 30];

export default function AdherenceSummary({ parentId, refreshKey = "" }) {
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!parentId) return;

    let active = true;
    setLoading(true);
    setError("");

    getAdherence(parentId, days)
      .then((response) => {
        if (active) setData(response);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [parentId, days, refreshKey]);

  const daily = data?.daily || [];
  const maxTotal = Math.max(1, ...daily.map((day) => day.total));
  const rate = data ? Math.round((data.completionRate ?? 0) * 100) : 0;

  return (
    <section className="card adherence-card">
      <div className="adherence-header">
        <div>
          <h3>Adherence summary</h3>
          <p className="muted small">
            Completion rate in {data?.timezone || "UTC"}
          </p>
        </div>
        <div
          className="filter-tabs"
          role="group"
          aria-label="Adherence range"
        >
          {DAY_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              className={`filter-tab ${days === option ? "active" : ""}`}
              onClick={() => setDays(option)}
              aria-pressed={days === option}
            >
              {option} days
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {loading && !data ? (
        <p className="muted">Loading adherence...</p>
      ) : data ? (
        <>
          <div className="adherence-overview">
            <div className="adherence-rate">
              <strong>{rate}%</strong>
              <span className="muted small">Completion rate</span>
            </div>
            <div className="adherence-stats">
              <span>
                <strong>{data.totals.completed}</strong> completed
              </span>
              <span>
                <strong>{data.totals.missed}</strong> missed
              </span>
              <span>
                <strong>{data.totals.total}</strong> total
              </span>
            </div>
          </div>

          <div
            className={`adherence-chart ${days === 30 ? "is-dense" : ""}`}
            role="img"
            aria-label={`${days}-day task adherence chart`}
          >
            {daily.map((day) => {
              const height =
                day.total > 0
                  ? Math.max(8, Math.round((day.total / maxTotal) * 100))
                  : 2;
              const completedPct =
                day.total > 0 ? (day.completed / day.total) * 100 : 0;
              const missedPct =
                day.total > 0 ? (day.missed / day.total) * 100 : 0;

              return (
                <div
                  key={day.date}
                  className="adherence-day"
                  title={`${day.date}: ${day.completed} completed, ${day.missed} missed`}
                >
                  <div className="adherence-bar-track">
                    <div
                      className="adherence-bar-stack"
                      style={{ height: `${height}%` }}
                    >
                      {day.total > 0 && (
                        <>
                          <div
                            className="adherence-bar-completed"
                            style={{ height: `${completedPct}%` }}
                          />
                          <div
                            className="adherence-bar-missed"
                            style={{ height: `${missedPct}%` }}
                          />
                        </>
                      )}
                    </div>
                  </div>
                  {days === 7 && (
                    <span className="adherence-day-label">
                      {day.date.slice(5)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="adherence-legend">
            <span>
              <i className="legend-dot legend-completed" /> Completed
            </span>
            <span>
              <i className="legend-dot legend-missed" /> Missed
            </span>
          </div>
        </>
      ) : null}
    </section>
  );
}
