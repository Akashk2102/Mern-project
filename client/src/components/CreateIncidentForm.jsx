import { useState } from "react";
import { ApiError } from "../api/client.js";
import { ticketsApi } from "../api/tickets.js";

const initialForm = {
  title: "",
  description: "",
  service: "",
  team: "",
  severity: "",
  createdBy: "",
  assignee: "",
};

function validate(values) {
  const errors = {};
  const required = ["title", "description", "service", "team", "severity", "createdBy"];
  for (const field of required) {
    if (!values[field].trim()) errors[field] = "This field is required.";
  }
  const maxLengths = {
    title: 200,
    description: 10000,
    service: 120,
    team: 120,
    createdBy: 120,
    assignee: 120,
  };
  for (const [field, max] of Object.entries(maxLengths)) {
    if (values[field].length > max) {
      errors[field] = `Must be ${max} characters or fewer.`;
    }
  }
  if (values.severity && !["P1", "P2", "P3", "P4"].includes(values.severity)) {
    errors.severity = "Choose a severity from P1 to P4.";
  }
  return errors;
}

export default function CreateIncidentForm({ onCreated }) {
  const [values, setValues] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [saving, setSaving] = useState(false);

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setApiError(null);
  }

  async function submit(event) {
    event.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    setApiError(null);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    try {
      const { data } = await ticketsApi.create(values);
      setValues(initialForm);
      onCreated(data);
    } catch (error) {
      if (error instanceof ApiError) setApiError(error);
      else throw error;
    } finally {
      setSaving(false);
    }
  }

  function field(name, label, options = {}) {
    const shared = {
      id: `create-${name}`,
      maxLength: options.maxLength,
      onChange: (event) => update(name, event.target.value),
      value: values[name],
    };

    return (
      <label className={options.wide ? "form-field form-field--wide" : "form-field"} htmlFor={shared.id}>
        <span>{label}{options.required && <b aria-hidden="true"> *</b>}</span>
        {options.multiline ? (
          <textarea {...shared} aria-invalid={Boolean(errors[name])} rows={3} />
        ) : options.select ? (
          <select {...shared} aria-invalid={Boolean(errors[name])}>
            <option value="">Select severity</option>
            {["P1", "P2", "P3", "P4"].map((severity) => (
              <option key={severity} value={severity}>{severity}</option>
            ))}
          </select>
        ) : (
          <input {...shared} aria-invalid={Boolean(errors[name])} />
        )}
        {errors[name] && <small className="field-error">{errors[name]}</small>}
      </label>
    );
  }

  return (
    <section className="panel create-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">New report</p>
          <h2>Create incident</h2>
        </div>
        <span className="new-indicator">● Intake</span>
      </div>
      <form className="form-grid" onSubmit={submit} noValidate>
        {field("title", "Incident title", { required: true, maxLength: 200, wide: true })}
        {field("description", "Description", { required: true, maxLength: 10000, multiline: true, wide: true })}
        {field("service", "Service", { required: true, maxLength: 120 })}
        {field("team", "Team", { required: true, maxLength: 120 })}
        {field("severity", "Severity", { required: true, select: true })}
        {field("createdBy", "Created by", { required: true, maxLength: 120 })}
        {field("assignee", "Assignee (optional)", { maxLength: 120 })}
        {apiError && (
          <div className="form-error form-field--wide" role="alert">
            <strong>
              {apiError.code === "DUPLICATE_ACTIVE_TICKET"
                ? "Duplicate active incident"
                : "Could not create incident"}
            </strong>
            <span>{apiError.message}</span>
          </div>
        )}
        <div className="form-actions form-field--wide">
          <button className="button button--primary" disabled={saving} type="submit">
            {saving ? "Creating…" : "Create incident"}
          </button>
        </div>
      </form>
    </section>
  );
}
