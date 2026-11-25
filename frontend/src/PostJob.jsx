import { useState } from "react";
import { useNavigate } from "react-router-dom";

function PostJob() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: "",
    company: "",
    location: "",
    description: "",
    required_skills: "",
    salary: "",
    deadline: "",
  });

  const [message, setMessage] = useState("");

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch(
        "http://127.0.0.1:8000/api/jobs/create/",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("access_token")}`,
          },
          body: JSON.stringify(form),
        }
      );

      const data = await response.json();

      if (response.ok) {
        setMessage("Job created successfully!");
        setTimeout(() => navigate("/recruiter-dashboard"), 1500);
      } else {
        setMessage(data.message || JSON.stringify(data));
      }
    } catch (error) {
      setMessage("Server error. Backend check karo.");
    }
  };

  return (
    <div style={{ padding: "30px", maxWidth: "600px", margin: "auto" }}>
      <h1>Post a Job</h1>

      <form onSubmit={handleSubmit}>
        {Object.keys(form).map((field) => (
          <div key={field} style={{ marginBottom: "15px" }}>
            <label>{field.replace("_", " ").toUpperCase()}</label>

            <input
              type={field === "deadline" ? "date" : "text"}
              name={field}
              value={form[field]}
              onChange={handleChange}
              required
              style={{
                display: "block",
                width: "100%",
                padding: "10px",
                marginTop: "5px",
              }}
            />
          </div>
        ))}

        <button type="submit">Create Job</button>
      </form>

      <p>{message}</p>

      <button onClick={() => navigate("/recruiter-dashboard")}>
        Back to Dashboard
      </button>
    </div>
  );
}

export default PostJob;