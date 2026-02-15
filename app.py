from flask import Flask, render_template
from config import Config
from extensions import db, limiter
import routes.public as public_routes

# Import models to ensure they are registered with SQLAlchemy
from models import PitchTemplate, SystemSetting

app = Flask(__name__)
app.config.from_object(Config)

# --- Init Extensions ---
db.init_app(app)
limiter.init_app(app)

# --- Register Routes ---
public_routes.register(app)

# --- Context Processors ---
@app.context_processor
def inject_settings():
    settings_dict = {}
    try:
        settings = SystemSetting.query.all()
        for s in settings:
            if s.is_enabled:
                settings_dict[s.key] = s.value
    except Exception:
        pass # Fail gracefully if DB not ready
    return dict(sys_settings=settings_dict)

# --- Global Error Handlers ---
@app.errorhandler(403)
def forbidden(e):
    return render_template('error.html', 
                           error_code=403, 
                           error_title="Access Denied", 
                           error_message="You do not have access to view this page."), 403

@app.errorhandler(404)
def page_not_found(e):
    return render_template('error.html', 
                           error_code=404, 
                           error_title="Page Not Found", 
                           error_message="The page you are looking for might have been removed or is temporarily unavailable."), 404

@app.errorhandler(500)
def internal_error(e):
    return render_template('error.html', 
                           error_code=500, 
                           error_title="Server Error", 
                           error_message="Something went wrong on our end. Please try again later."), 500

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(debug=True)