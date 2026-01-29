#!/bin/bash

# Dad's Memoirs Installer
# Double-click this file to install everything

set -e

echo "=========================================="
echo "   Dad's Memoirs - Installer"
echo "=========================================="
echo ""

cd ~

# Check for Xcode Command Line Tools (needed for git)
if ! xcode-select -p &>/dev/null; then
    echo "Installing Command Line Tools (this may take a few minutes)..."
    xcode-select --install
    echo ""
    echo "Please click 'Install' in the popup window, wait for it to finish,"
    echo "then run this installer again."
    read -p "Press Enter to exit..."
    exit 0
fi

# Install Homebrew if not present (makes installing Node easier)
if ! command -v brew &>/dev/null; then
    echo "Installing Homebrew (package manager)..."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

    # Add Homebrew to PATH for Apple Silicon Macs
    if [[ -f /opt/homebrew/bin/brew ]]; then
        eval "$(/opt/homebrew/bin/brew shellenv)"
        echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
    fi
fi

# Install Node.js if not present
if ! command -v node &>/dev/null; then
    echo "Installing Node.js..."
    brew install node
fi

# Install Ollama if not present
if ! command -v ollama &>/dev/null; then
    echo "Installing Ollama (AI engine)..."
    brew install ollama
fi

# Clone or update the repository
echo ""
echo "Downloading Dad's Memoirs app..."
if [ -d ~/Desktop/dadsmemoir ]; then
    echo "App folder exists, updating..."
    cd ~/Desktop/dadsmemoir
    git pull
else
    cd ~/Desktop
    git clone https://github.com/maxzipperman/dadsmemoir.git
    cd ~/Desktop/dadsmemoir
fi

# Create environment file
echo "Setting up configuration..."
cat > .env.local << 'ENVEOF'
NEXT_PUBLIC_SUPABASE_URL=https://ipyamuhwlmzcyiwsaink.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlweWFtdWh3bG16Y3lpd3NhaW5rIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzgwOTMxNzMsImV4cCI6MjA1MzY2OTE3M30.Xelg9HcCkBXuEgWYBpBQkCD04cKvR91fvqq2w_th5hY
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL_FAST=llama3.2:3b
OLLAMA_MODEL_QUALITY=llama3.1:8b
ENVEOF

# Install npm dependencies
echo "Installing app dependencies (this may take a minute)..."
npm install

# Pull the AI models
echo ""
echo "Downloading AI models (this may take several minutes)..."
echo "Downloading fast model..."
ollama pull llama3.2:3b
echo "Downloading quality model (larger, optional)..."
ollama pull llama3.1:8b

# Create the launcher script
echo "Creating desktop shortcut..."
cat > ~/Desktop/StartMemoirs.command << 'LAUNCHEOF'
#!/bin/bash

cd ~/Desktop/dadsmemoir

# Start Ollama if not running
if ! pgrep -x "ollama" > /dev/null; then
    ollama serve &>/dev/null &
    sleep 3
fi

# Open browser after dev server starts
(sleep 6 && open http://localhost:3000) &

# Start the app (this keeps running until you close the terminal)
npm run dev
LAUNCHEOF

chmod +x ~/Desktop/StartMemoirs.command

# Create a nice app icon (optional AppleScript wrapper)
mkdir -p ~/Desktop/DadsMemoirs.app/Contents/MacOS
cat > ~/Desktop/DadsMemoirs.app/Contents/MacOS/DadsMemoirs << 'APPEOF'
#!/bin/bash
open ~/Desktop/StartMemoirs.command
APPEOF
chmod +x ~/Desktop/DadsMemoirs.app/Contents/MacOS/DadsMemoirs

cat > ~/Desktop/DadsMemoirs.app/Contents/Info.plist << 'PLISTEOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleExecutable</key>
    <string>DadsMemoirs</string>
    <key>CFBundleName</key>
    <string>Dad's Memoirs</string>
    <key>CFBundleIdentifier</key>
    <string>com.dadsmemoirs.app</string>
    <key>CFBundleVersion</key>
    <string>1.0</string>
    <key>LSUIElement</key>
    <true/>
</dict>
</plist>
PLISTEOF

echo ""
echo "=========================================="
echo "   Installation Complete!"
echo "=========================================="
echo ""
echo "You now have two ways to start the app:"
echo ""
echo "1. Double-click 'DadsMemoirs' app on your Desktop"
echo "2. Double-click 'StartMemoirs.command' on your Desktop"
echo ""
echo "A Terminal window will open - that's normal!"
echo "Keep it open while writing. Close it when done."
echo ""
read -p "Press Enter to finish..."
