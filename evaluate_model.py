import json
import joblib
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.metrics import r2_score, mean_absolute_error, mean_squared_error

df = pd.read_csv("student_mental_health.csv")
df = df.drop_duplicates()
df["Physical_Activity_Hours"] = df["Physical_Activity_Hours"].clip(lower=0)

with open("ml/artifacts/country_groups.json") as f:
    config = json.load(f)

top_countries = set(config["top_countries"])
fallback = config["fallback_country"]

df["Grouped_country"] = df["Country"].apply(
    lambda c: c if c in top_countries else fallback
)

model = joblib.load("ml/artifacts/Mental_Health_Model.pkl")

features = list(model.feature_names_in_)
X = df[features]
y = df["Mental_Health_Score"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.30, random_state=42
)

train_pred = model.predict(X_train)
test_pred = model.predict(X_test)

print("\nDEPLOYED MODEL EVALUATION")
print("-------------------------")
print("Dataset rows:", len(df))
print("Training rows:", len(X_train))
print("Testing rows:", len(X_test))
print("Training R2:", round(r2_score(y_train, train_pred), 6))
print("Testing R2:", round(r2_score(y_test, test_pred), 6))
print("Test MAE:", round(mean_absolute_error(y_test, test_pred), 6))
print("Test RMSE:", round(mean_squared_error(y_test, test_pred) ** 0.5, 6))
