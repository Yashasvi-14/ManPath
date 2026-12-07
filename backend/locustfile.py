
import os
from locust import HttpUser, task, between

class ManPathUser(HttpUser):
    wait_time = between(0.5, 1.5)

    def on_start(self):
        token = os.getenv("MANPATH_ACCESS_TOKEN")
        if not token:
            raise RuntimeError("MANPATH_ACCESS_TOKEN is not set")

        self.headers = {
            "Authorization": f"Bearer {token}"
        }

    @task
    def predict(self):
        payload = {
            "Study_Hours": 4,
            "Age": 21,
            "Avg_Daily_Usage_Hours": 5,
            "Daily_Unlocks": 80,
            "Physical_Activity_Hours": 1,
            "Sleep_Hours_Per_Night": 7,
            "Stress_Level": "Low",
            "Gender": "Female",
            "Academic_Level": "Graduate",
            "Most_Used_Platform": "Facebook",
            "Purpose_Of_Use": "Education",
            "Country": "India"
        }

        with self.client.post(
            "/predict",
            json=payload,
            headers=self.headers,
            name="POST /predict",
            catch_response=True
        ) as response:
            if response.status_code == 200:
                response.success()
            else:
                response.failure(
                    f"HTTP {response.status_code}: {response.text[:200]}"
                )
