// Shows the server's message (error.message) and, if any, the failed fields.
export default function ErrorMessage({ error, onDismiss }) {
  if (!error) return null;
  const details = error.details ?? [];
  return (
    <div className="error" role="alert">
      <strong>{error.message}</strong>
      {details.length > 0 && (
        <ul>
          {details.map((d) => (
            <li key={`${d.field}-${d.message}`}>
              {d.field}: {d.message}
            </li>
          ))}
        </ul>
      )}
      {onDismiss && (
        <button type="button" className="link-button" onClick={onDismiss}>
          Dismiss
        </button>
      )}
    </div>
  );
}
