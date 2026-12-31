import xml.etree.ElementTree as ET
from pathlib import Path

ANDROID_NS = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ANDROID_NS)

def attr(name: str) -> str:
    return f"{{{ANDROID_NS}}}{name}"

manifest_path = Path("android/app/src/main/AndroidManifest.xml")
tree = ET.parse(manifest_path)
root = tree.getroot()

# 1. Ensure RECEIVE_BOOT_COMPLETED permission exists
existing_perms = {
    el.attrib.get(attr("name"))
    for el in root.findall("uses-permission")
}
for perm_name in (
    "android.permission.RECEIVE_BOOT_COMPLETED",
    "android.permission.POST_NOTIFICATIONS",
):
    if perm_name not in existing_perms:
        perm = ET.Element("uses-permission", {attr("name"): perm_name})
        root.insert(0, perm)

app = root.find("application")
if app is None:
    raise RuntimeError("<application> not found in AndroidManifest.xml")

# 2. Move MAIN/LAUNCHER intent-filter off MainActivity onto activity-alias entries
main_activity = None
for act in app.findall("activity"):
    name = act.attrib.get(attr("name"), "")
    if name in (".MainActivity", "com.aistudio.you.rlmvzq.MainActivity"):
        main_activity = act
        break

if main_activity is not None:
    for inf in list(main_activity.findall("intent-filter")):
        actions = {a.attrib.get(attr("name")) for a in inf.findall("action")}
        cats = {c.attrib.get(attr("name")) for c in inf.findall("category")}
        if "android.intent.action.MAIN" in actions and "android.intent.category.LAUNCHER" in cats:
            main_activity.remove(inf)

existing_aliases = {el.attrib.get(attr("name")) for el in app.findall("activity-alias")}
alias_specs = [
    (".MainActivityAliasSmile", True, "@mipmap/ic_launcher_smile"),
    (".MainActivityAliasAnnoyed", False, "@mipmap/ic_launcher_annoyed"),
    (".MainActivityAliasAngry", False, "@mipmap/ic_launcher_angry"),
    (".MainActivityAliasSad", False, "@mipmap/ic_launcher_sad"),
]
for alias_name, enabled, icon_ref in alias_specs:
    if alias_name in existing_aliases:
        continue
    alias = ET.SubElement(app, "activity-alias", {
        attr("name"): alias_name,
        attr("enabled"): "true" if enabled else "false",
        attr("exported"): "true",
        attr("icon"): icon_ref,
        attr("roundIcon"): icon_ref,
        attr("label"): "@string/app_name",
        attr("targetActivity"): ".MainActivity",
    })
    inf = ET.SubElement(alias, "intent-filter")
    ET.SubElement(inf, "action", {attr("name"): "android.intent.action.MAIN"})
    ET.SubElement(inf, "category", {attr("name"): "android.intent.category.LAUNCHER"})

# 3. Register YouWidgetProvider and YouMoodReceiver
existing_receivers = {el.attrib.get(attr("name")) for el in app.findall("receiver")}

if ".YouWidgetProvider" not in existing_receivers:
    widget_rec = ET.SubElement(app, "receiver", {
        attr("name"): ".YouWidgetProvider",
        attr("exported"): "true",
        attr("label"): "@string/widget_label",
    })
    winf = ET.SubElement(widget_rec, "intent-filter")
    ET.SubElement(winf, "action", {attr("name"): "android.appwidget.action.APPWIDGET_UPDATE"})
    ET.SubElement(widget_rec, "meta-data", {
        attr("name"): "android.appwidget.provider",
        attr("resource"): "@xml/widget_you_info",
    })

if ".YouMoodReceiver" not in existing_receivers:
    mood_rec = ET.SubElement(app, "receiver", {
        attr("name"): ".YouMoodReceiver",
        attr("exported"): "false",
    })
    minf = ET.SubElement(mood_rec, "intent-filter")
    for act_name in [
        "android.intent.action.BOOT_COMPLETED",
        "android.intent.action.TIME_SET",
        "android.intent.action.TIMEZONE_CHANGED",
        "android.intent.action.DATE_CHANGED",
        "com.aistudio.you.rlmvzq.ACTION_UPDATE_MOOD",
    ]:
        ET.SubElement(minf, "action", {attr("name"): act_name})

ET.indent(tree, space="    ")
tree.write(manifest_path, encoding="utf-8", xml_declaration=True)
print("Patched AndroidManifest.xml with mood aliases, YouWidgetProvider, and YouMoodReceiver.")
