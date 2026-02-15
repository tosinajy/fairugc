from extensions import db
from datetime import datetime

# --- PRICING MODELS ---

class BaseRate(db.Model):
    __tablename__ = 'base_rates'
    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(50), unique=True, nullable=False)
    name = db.Column(db.String(100), nullable=False)
    category = db.Column(db.String(50), default='video_asset') # video_asset, static_asset, service_fee
    description = db.Column(db.String(200))
    icon_class = db.Column(db.String(50), default='fas fa-video')
    base_price = db.Column(db.Integer, nullable=False)
    sort_order = db.Column(db.Integer, default=0)
    updated_by = db.Column(db.String(100))
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class BundleDiscount(db.Model):
    """Dynamic discount rules (e.g. 3 Videos = 10% off)."""
    __tablename__ = 'bundle_discounts'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False) # e.g. "3 Video Starter Pack"
    requirements = db.Column(db.JSON, nullable=False) # e.g. {'video': 3, 'photo': 0}
    discount_percent = db.Column(db.Float, nullable=False) # e.g. 0.10
    is_active = db.Column(db.Boolean, default=True)
    updated_by = db.Column(db.String(100))
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class PlatformFormat(db.Model):
    __tablename__ = 'platform_formats'
    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(50), unique=True, nullable=False)
    name = db.Column(db.String(100), nullable=False)
    multiplier = db.Column(db.Float, nullable=False, default=1.0)
    icon_class = db.Column(db.String(50), default='fas fa-mobile-alt')
    sort_order = db.Column(db.Integer, default=0)
    updated_by = db.Column(db.String(100))
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class NicheMultiplier(db.Model):
    __tablename__ = 'niche_multipliers'
    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(50), unique=True, nullable=False)
    name = db.Column(db.String(100), nullable=False)
    multiplier = db.Column(db.Float, nullable=False, default=1.0)
    logic_note = db.Column(db.String(200))
    sort_order = db.Column(db.Integer, default=0)
    updated_by = db.Column(db.String(100))
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class ComplexityMultiplier(db.Model):
    __tablename__ = 'complexity_multipliers'
    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(50), unique=True, nullable=False)
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.String(200))
    multiplier = db.Column(db.Float, nullable=False, default=1.0)
    sort_order = db.Column(db.Integer, default=0)
    updated_by = db.Column(db.String(100))
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class ExperienceMultiplier(db.Model):
    __tablename__ = 'experience_multipliers'
    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(50), unique=True, nullable=False)
    name = db.Column(db.String(100), nullable=False)
    years_range = db.Column(db.String(50))
    description = db.Column(db.String(200))
    multiplier = db.Column(db.Float, nullable=False, default=1.0)
    sort_order = db.Column(db.Integer, default=0)
    updated_by = db.Column(db.String(100))
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class UsageRight(db.Model):
    __tablename__ = 'usage_rights'
    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(50), unique=True, nullable=False)
    name = db.Column(db.String(100), nullable=False)
    multiplier = db.Column(db.Float, nullable=False, default=0.0)
    
    # New Fields for Whitelisting
    is_whitelisting = db.Column(db.Boolean, default=False)
    flat_fee = db.Column(db.Float, nullable=False, default=0.0)
    
    # Apply to Production Total (e.g. Rush Fees)
    apply_to_production_total = db.Column(db.Boolean, default=False)

    is_premium = db.Column(db.Boolean, default=False)
    sort_order = db.Column(db.Integer, default=0)
    updated_by = db.Column(db.String(100))
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

# --- CONTENT MODELS ---

class PitchTemplate(db.Model):
    __tablename__ = 'pitch_templates'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    mood = db.Column(db.String(50)) 
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_by = db.Column(db.String(100))
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class SystemSetting(db.Model):
    __tablename__ = 'system_settings'
    key = db.Column(db.String(50), primary_key=True)
    value = db.Column(db.Text)
    is_enabled = db.Column(db.Boolean, default=False)
    description = db.Column(db.String(200))
    updated_by = db.Column(db.String(100))
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)