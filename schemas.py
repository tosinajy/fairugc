from marshmallow import Schema, fields, validate, EXCLUDE

class ItemSchema(Schema):
    class Meta:
        unknown = EXCLUDE
    slug = fields.Str(required=True)
    quantity = fields.Int(required=True, validate=validate.Range(min=1))
    platform = fields.Str(required=True)
    
    # New Granular Fields
    complexity = fields.Str(missing='simple')
    custom_rate = fields.Float(missing=None, allow_none=True)
    add_resize = fields.Boolean(missing=False)
    add_raw = fields.Boolean(missing=False)
    
    # Phase 2: Hook Variations
    hook_quantity = fields.Int(missing=0, validate=validate.Range(min=0))

class CalculationSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    items = fields.List(fields.Nested(ItemSchema), missing=[])
    
    experience_level = fields.Str(
        required=True,
        validate=validate.OneOf([
            "beginner", "intermediate", "pro"
        ], error="Invalid experience level.")
    )
    niche = fields.Str(
        required=True, 
        validate=validate.OneOf([
            "lifestyle", "beauty", "health", "home", "tech", "finance"
        ], error="Invalid niche.")
    )
    
    usage_rights = fields.List(fields.Str(), missing=[])
    addons = fields.List(fields.Str(), missing=[])
    apply_discounts = fields.Boolean(missing=True)
    
    # Retainer Logic
    is_retainer = fields.Boolean(missing=False)
    retainer_months = fields.Int(missing=1)
    
    # Phase 2: Manual Adjustment
    manual_adjustment = fields.Float(missing=0.0)

    # Phase 3: New Business Logic
    turnaround_time = fields.Str(
        missing="standard",
        validate=validate.OneOf(["standard", "expedited", "rush"])
    )
    organic_usage = fields.Str(
        missing="drive",
        validate=validate.OneOf(["drive", "posted"])
    )