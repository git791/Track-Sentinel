import os
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

FIA_ARTICLES = [
    {"article": "Appendix H, Art. 2.4.5", "title": "Yellow Flag Procedures", "summary": "When a yellow flag is displayed, drivers must reduce speed significantly, not overtake, and be prepared to change direction or stop. A single waved yellow indicates danger beside the track; double waved yellows indicate that the track is wholly or partly blocked. Drivers must slow down sufficiently to ensure they can maintain control and stop if necessary."},
    {"article": "Appendix H, Art. 2.4.6", "title": "Red Flag Procedures", "summary": "The red flag signals that the session or race has been suspended. All drivers must immediately slow down, cease overtaking, and proceed slowly to the pit lane or a designated stopping area. The Clerk of the Course may order the red flag when conditions are deemed too dangerous to continue, such as major debris, extreme weather, or a critical safety incident requiring immediate marshalling."},
    {"article": "Appendix H, Art. 2.5.5", "title": "Safety Car Deployment Criteria", "summary": "The Safety Car may be deployed at the discretion of the Clerk of the Course when a vehicle is stranded in a dangerous position, when conditions require a significant reduction in speed by all competitors, when a vehicle or large piece of debris is on the racing line, or when marshals need to work on or near the circuit under conditions where local yellow flags alone are insufficient for safety."},
    {"article": "Appendix H, Art. 2.5.5.b", "title": "Virtual Safety Car (VSC) Deployment Criteria", "summary": "The Virtual Safety Car procedure may be initiated when double yellow flags are needed on any section of track but the circumstances do not warrant deployment of the physical Safety Car. Under VSC, all drivers must reduce their speed to a prescribed minimum sector time and must not enter the pit lane unless permitted. VSC is suitable when a car is stationary beside the track in a non-critical position and recovery can be completed quickly."},
    {"article": "Appendix H, Art. 2.5.5.n", "title": "Safety Car Restart Procedures", "summary": "When the Clerk of the Course determines it is safe to resume racing, the Safety Car lights will be extinguished. Drivers must maintain formation and not overtake until they pass the first Safety Car line on the start/finish straight. The race leader dictates the pace until the green flag or light panels indicate full race speed may be resumed."},
    {"article": "Appendix H, Art. 3.2", "title": "Post-Incident Procedures", "summary": "After any incident, the Clerk of the Course must be informed immediately via radio by the nearest marshal post. An incident report (Form I) must be filed within 30 minutes. Any vehicle involved in an incident must be inspected by the technical delegate before returning to the circuit. Medical services must attend any incident involving driver contact with barriers exceeding a threshold g-force reading."},
    {"article": "Appendix H, Art. 4.1", "title": "Marshal Duties and Positioning", "summary": "Marshals must be stationed at designated posts around the circuit with clear visibility of their assigned zone. Each post must have a minimum complement of trained flag marshals, fire marshals, and a post chief. Marshals must not enter the track surface under green flag conditions. Under yellow flag conditions, marshals may enter the track only after receiving authorization from Race Control and confirming all approaching traffic has been warned."},
    {"article": "Appendix H, Art. 2.6.2", "title": "Stationary Vehicle on Racing Line", "summary": "If a vehicle is stationary on the racing line or in a position where it presents an immediate danger to other competitors, the Clerk of the Course must immediately deploy a minimum of double waved yellow flags in the relevant zone and consider deployment of the Safety Car or VSC. The vehicle must be recovered as quickly as possible using an approved recovery vehicle. Marshals must not push a vehicle that is on the racing line unless all traffic has been neutralised."},
    {"article": "Appendix H, Art. 2.7.1", "title": "Medical Intervention Criteria", "summary": "The medical car shall be dispatched immediately when telemetry or visual evidence suggests an impact exceeding a threshold deceleration, when a driver does not exit the vehicle within a reasonable time after an incident, or when fire is reported. The medical delegate has authority to request race neutralization if medical access is impeded by circuit conditions."}
]

HISTORICAL_INCIDENTS = [
    {"year": 2014, "grandPrix": "Japanese Grand Prix", "track": "Suzuka", "driversInvolved": ["Jules Bianchi"], "description": "Bianchi's Marussia struck a recovery crane attending to Sutil's Sauber at Dunlop Curve under Safety Car conditions in heavy rain. The accident led to critical head injuries and ultimately proved fatal. This incident directly precipitated the introduction of the Halo device and reforms to recovery vehicle procedures.", "severity": "CRITICAL", "outcome": "Fatal injuries sustained; race not stopped at time of incident", "responseDeployed": "Safety Car (already deployed before incident)"},
    {"year": 2020, "grandPrix": "Bahrain Grand Prix", "track": "Bahrain International Circuit", "driversInvolved": ["Romain Grosjean"], "description": "Grosjean's Haas penetrated the Armco barrier at Turn 3 on the opening lap at approximately 220 km/h, splitting the car in half and igniting a fire. The driver was trapped for 28 seconds before self-extracting through flames. The Halo device was credited with saving his life. Peak deceleration was measured at 67G.", "severity": "CRITICAL", "outcome": "Driver extracted with burns to hands; red flag issued", "responseDeployed": "Red Flag"},
    {"year": 2019, "grandPrix": "Belgian Grand Prix (F2)", "track": "Spa-Francorchamps", "driversInvolved": ["Anthoine Hubert", "Juan Manuel Correa"], "description": "Hubert's car was struck broadside by Correa at Raidillon/Eau Rouge at approximately 270 km/h after Hubert had spun and come to rest in the run-off area. The impact was measured at 81.8G. Hubert sustained fatal injuries; Correa suffered severe leg injuries requiring multiple surgeries.", "severity": "CRITICAL", "outcome": "Fatal for Hubert; Correa seriously injured; race cancelled", "responseDeployed": "Red Flag"},
    {"year": 1994, "grandPrix": "San Marino Grand Prix", "track": "Imola", "driversInvolved": ["Ayrton Senna"], "description": "Senna's Williams left the track at Tamburello corner on lap 7, striking a concrete barrier at approximately 233 km/h. The deceleration was estimated at over 200G. The incident was fatal and led to sweeping safety reforms including circuit redesigns, improved barriers, and enhanced medical protocols across all FIA-sanctioned circuits.", "severity": "CRITICAL", "outcome": "Fatal; race continued under red flag procedures", "responseDeployed": "Red Flag"},
    {"year": 2022, "grandPrix": "British Grand Prix", "track": "Silverstone", "driversInvolved": ["Guanyu Zhou", "George Russell", "Alexander Albon"], "description": "Zhou's Alfa Romeo was launched upside down at the Abbey corner on the opening lap following contact, sliding inverted along the gravel trap and over the tyre barrier into the catch fencing. The Halo device prevented head contact with the ground. Russell and Albon were also involved. Zhou was uninjured.", "severity": "CRITICAL", "outcome": "Red flag; driver extracted uninjured; Halo credited", "responseDeployed": "Red Flag"},
    {"year": 2021, "grandPrix": "Italian Grand Prix", "track": "Monza", "driversInvolved": ["Lewis Hamilton", "Max Verstappen"], "description": "Verstappen and Hamilton collided at the Turn 1-2 chicane. Verstappen's Red Bull was launched over the top of Hamilton's Mercedes, with the rear wheel striking Hamilton's helmet and Halo. Both drivers retired. The Halo was again credited with preventing serious injury.", "severity": "HIGH", "outcome": "Both retired; Halo credited; racing incident penalty applied", "responseDeployed": "Local Yellow / VSC"}
]

def generate_fia_pdf():
    os.makedirs("documents", exist_ok=True)
    doc = SimpleDocTemplate("documents/FIA_Sporting_Code_Appendix_H.pdf", pagesize=letter)
    styles = getSampleStyleSheet()
    
    # Custom styles
    title_style = styles['Heading1']
    subtitle_style = styles['Heading2']
    normal_style = styles['Normal']
    
    story = []
    story.append(Paragraph("FIA International Sporting Code", title_style))
    story.append(Paragraph("Appendix H - Recommendations for the supervision of the road and emergency services", subtitle_style))
    story.append(Spacer(1, 12))
    
    for article in FIA_ARTICLES:
        story.append(Paragraph(f"<b>{article['article']} - {article['title']}</b>", subtitle_style))
        story.append(Spacer(1, 6))
        story.append(Paragraph(article['summary'], normal_style))
        story.append(Spacer(1, 12))
        
    doc.build(story)
    print("Generated documents/FIA_Sporting_Code_Appendix_H.pdf")

def generate_historical_pdf():
    os.makedirs("documents", exist_ok=True)
    doc = SimpleDocTemplate("documents/Historical_F1_Incidents.pdf", pagesize=letter)
    styles = getSampleStyleSheet()
    
    title_style = styles['Heading1']
    subtitle_style = styles['Heading2']
    normal_style = styles['Normal']
    
    story = []
    story.append(Paragraph("Historical F1 Incidents Database", title_style))
    story.append(Spacer(1, 12))
    
    for incident in HISTORICAL_INCIDENTS:
        title = f"{incident['year']} {incident['grandPrix']} ({incident['track']})"
        story.append(Paragraph(f"<b>{title}</b>", subtitle_style))
        story.append(Spacer(1, 6))
        
        details = f"""
        <b>Drivers Involved:</b> {', '.join(incident['driversInvolved'])}<br/>
        <b>Severity:</b> {incident['severity']}<br/>
        <b>Response Deployed:</b> {incident['responseDeployed']}<br/>
        <b>Outcome:</b> {incident['outcome']}<br/>
        <b>Description:</b> {incident['description']}
        """
        story.append(Paragraph(details, normal_style))
        story.append(Spacer(1, 12))
        
    doc.build(story)
    print("Generated documents/Historical_F1_Incidents.pdf")

if __name__ == "__main__":
    generate_fia_pdf()
    generate_historical_pdf()
