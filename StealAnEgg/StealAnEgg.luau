--!nocheck
-- NaruHub | Monitoring Steal An Egg (ultra-lightweight)
-- Auto-monitoring only -- no UI inputs, no poster gen, no toggles.

------------------------------------------------------------
-- Cleanup dari run sebelumnya
------------------------------------------------------------
do
	local containers = {}
	local ok, hui = pcall(function()
		return gethui and gethui()
	end)
	if ok and hui then
		table.insert(containers, hui)
	end
	local coreGui = game:GetService("CoreGui")
	table.insert(containers, coreGui)
	local robloxGui = coreGui:FindFirstChild("RobloxGui")
	if robloxGui then
		table.insert(containers, robloxGui)
	end
	for _, container in ipairs(containers) do
		for _, child in ipairs(container:GetChildren()) do
			if child.Name == "StealAnEggGUI" or child.Name == "StealAnEggDropdown" or child.Name == "NaruHubMonitor" then
				child:Destroy()
			end
		end
	end
end

------------------------------------------------------------
-- Key Gate
------------------------------------------------------------
local VERSION = "v3.11.4"
local SERVER_BASE_URL = "https://naruhub.my.id"
local function redactKey(value)
	value = tostring(value or "")
	if value == "" then
		return ""
	end
	if #value <= 6 then
		return string.rep("*", #value)
	end
	return value:sub(1, 3) .. "***" .. value:sub(-2)
end

local function logRequest(_tag, _url, _method, _statusCode, _responseBody, _err, _extra)
end

local DEVICE_ID = "unknown"
pcall(function()
	if gethwid then
		DEVICE_ID = gethwid()
	end
end)

local GRANTED_VIA_GLOBAL = true
local ACCESS_KEY_USED = ""

do
	local HttpService = game:GetService("HttpService")

	local function checkAccess(key)
		local body = HttpService:JSONEncode({ key = key or "" })
		local reqUrl = SERVER_BASE_URL .. "/api/check-access"
		local ok, res = pcall(function()
			return request({
				Url = reqUrl,
				Method = "POST",
				Headers = { ["Content-Type"] = "application/json" },
				Body = body,
			})
		end)
		if not ok or not res then
			logRequest("check-access", reqUrl, "POST", nil, nil, res, "request_failed")
			return false, "Ga bisa hubungin server verifikasi -- coba lagi bentar.", true
		end
		logRequest("check-access", reqUrl, "POST", res.StatusCode, res.Body, nil, "key=" .. redactKey(key))
		if not res.Body then
			return false, "Ga bisa hubungin server verifikasi -- coba lagi bentar.", true
		end
		local decodeOk, parsed = pcall(function()
			return HttpService:JSONDecode(res.Body)
		end)
		if not decodeOk or type(parsed) ~= "table" then
			return false, "Respon server ga valid."
		end
		if parsed.ok then
			return true
		end
		return false, parsed.error or "Key salah."
	end

	local globalKey = ""
	pcall(function()
		if type(_G.NaruHub_Key) == "string" then
			globalKey = _G.NaruHub_Key
		end
	end)

	local granted, _errMsg, serverDown = checkAccess(globalKey)
	if not granted and globalKey ~= "" and serverDown then
		granted = true
	end
	GRANTED_VIA_GLOBAL = granted
	ACCESS_KEY_USED = globalKey

	if not granted then
		local container
		pcall(function()
			container = gethui and gethui()
		end)
		container = container or game:GetService("CoreGui")

		local screenGui = Instance.new("ScreenGui")
		screenGui.Name = "StealAnEggKeyGate"
		screenGui.ResetOnSpawn = false
		screenGui.DisplayOrder = 9999
		screenGui.IgnoreGuiInset = true
		screenGui.Parent = container

		local frame = Instance.new("Frame")
		frame.Size = UDim2.new(0, 340, 0, 196)
		frame.Position = UDim2.new(0.5, -170, 0.5, -98)
		frame.BackgroundColor3 = Color3.fromRGB(20, 20, 31)
		frame.BorderSizePixel = 0
		frame.Parent = screenGui
		Instance.new("UICorner", frame).CornerRadius = UDim.new(0, 12)

		local title = Instance.new("TextLabel")
		title.Text = "NaruHub -- Masukin Access Key"
		title.Font = Enum.Font.GothamBold
		title.TextSize = 16
		title.TextColor3 = Color3.fromRGB(232, 232, 240)
		title.BackgroundTransparency = 1
		title.Size = UDim2.new(1, -20, 0, 28)
		title.Position = UDim2.new(0, 10, 0, 12)
		title.TextXAlignment = Enum.TextXAlignment.Left
		title.Parent = frame

		local input = Instance.new("TextBox")
		input.PlaceholderText = "Access key..."
		input.Text = ""
		input.Font = Enum.Font.Gotham
		input.TextSize = 14
		input.TextColor3 = Color3.fromRGB(232, 232, 240)
		input.BackgroundColor3 = Color3.fromRGB(28, 28, 43)
		input.Size = UDim2.new(1, -20, 0, 36)
		input.Position = UDim2.new(0, 10, 0, 52)
		input.ClearTextOnFocus = false
		input.Parent = frame
		Instance.new("UICorner", input).CornerRadius = UDim.new(0, 8)

		local status = Instance.new("TextLabel")
		status.Text = "Device kamu belum di-whitelist. Masukin access key buat lanjut."
		status.Font = Enum.Font.Gotham
		status.TextSize = 12
		status.TextColor3 = Color3.fromRGB(139, 139, 163)
		status.TextWrapped = true
		status.BackgroundTransparency = 1
		status.Size = UDim2.new(1, -20, 0, 54)
		status.Position = UDim2.new(0, 10, 0, 96)
		status.TextXAlignment = Enum.TextXAlignment.Left
		status.TextYAlignment = Enum.TextYAlignment.Top
		status.Parent = frame

		local submit = Instance.new("TextButton")
		submit.Text = "Submit"
		submit.Font = Enum.Font.GothamBold
		submit.TextSize = 14
		submit.TextColor3 = Color3.fromRGB(26, 16, 48)
		submit.BackgroundColor3 = Color3.fromRGB(167, 139, 250)
		submit.Size = UDim2.new(1, -20, 0, 34)
		submit.Position = UDim2.new(0, 10, 0, 154)
		submit.Parent = frame
		Instance.new("UICorner", submit).CornerRadius = UDim.new(0, 8)

		local resultEvent = Instance.new("BindableEvent")
		local submitting = false

		local function trySubmit()
			if submitting then
				return
			end
			submitting = true
			status.Text = "Ngecek key..."
			status.TextColor3 = Color3.fromRGB(139, 139, 163)
			local okNow, reason = checkAccess(input.Text)
			if okNow then
				status.Text = "Key valid, lanjut..."
				status.TextColor3 = Color3.fromRGB(52, 211, 153)
				task.wait(0.3)
				resultEvent:Fire()
			else
				status.Text = tostring(reason)
				status.TextColor3 = Color3.fromRGB(248, 113, 113)
				submitting = false
			end
		end

		submit.MouseButton1Click:Connect(trySubmit)
		input.FocusLost:Connect(function(enterPressed)
			if enterPressed then
				trySubmit()
			end
		end)

		resultEvent.Event:Wait()
		screenGui:Destroy()
	end
end

if not GRANTED_VIA_GLOBAL then
	return
end

------------------------------------------------------------
-- NaruUI (loaded from GitHub)
------------------------------------------------------------
local httpGet = game.HttpGet or HttpGet
local _naruSrc = httpGet(game, "https://raw.githubusercontent.com/MasPutram/NaruHub/main/NaruUI/NaruUI.luau?v=" .. tostring(tick()))
local _naruFn, _naruErr = loadstring(_naruSrc)
if not _naruFn then
	error("NaruUI loadstring failed: " .. tostring(_naruErr))
end
local NaruUI = _naruFn()

------------------------------------------------------------
-- Game data access
------------------------------------------------------------
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local Workspace = game:GetService("Workspace")
local HttpService = game:GetService("HttpService")
local TeleportService = game:GetService("TeleportService")
local LocalPlayer = Players.LocalPlayer

------------------------------------------------------------
-- Auto Performance Booster (runs on load — no toggle)
--   Targets 4 sources of lag:
--   1. All pets (Workspace pet models)
--   2. All growing/placed eggs
--   3. Floating money BillboardGuis
--   4. WALL RIGHT + WALL LEFT (huge collision walls between areas)
------------------------------------------------------------
task.spawn(function()
	local myChar
	local function isMine(inst)
		myChar = myChar or LocalPlayer.Character
		return myChar and inst:IsDescendantOf(myChar)
	end

	local function hideBasePart(p)
		pcall(function()
			p.Transparency = 1
			for _, d in ipairs(p:GetDescendants()) do
				if d:IsA("Decal") or d:IsA("Texture") then
					d.Transparency = 1
				elseif d:IsA("ParticleEmitter") or d:IsA("Beam") or d:IsA("Trail")
					or d:IsA("Smoke") or d:IsA("Fire") or d:IsA("Sparkles") then
					d.Enabled = false
				elseif d:IsA("SurfaceGui") or d:IsA("BillboardGui") then
					d.Enabled = false
				elseif d:IsA("Light") then
					d.Enabled = false
				end
			end
		end)
	end

	local function hideModelParts(model, skipOwnerCheck)
		if not skipOwnerCheck and isMine(model) then return end
		for _, d in ipairs(model:GetDescendants()) do
			if d:IsA("BasePart") then
				hideBasePart(d)
			elseif d:IsA("ParticleEmitter") or d:IsA("Beam") or d:IsA("Trail")
				or d:IsA("Smoke") or d:IsA("Fire") or d:IsA("Sparkles") then
				pcall(function() d.Enabled = false end)
			elseif d:IsA("SurfaceGui") or d:IsA("BillboardGui") then
				pcall(function() d.Enabled = false end)
			end
		end
	end

	local PET_PARENT_NAMES = { PetHolders = true, Pets = true, ActivePets = true, PetRenders = true, ClientRenderedAssets = true }
	local EGG_PARENT_NAMES = { PlacedEggRenders = true, GrowingEggs = true, EggRenders = true, PlacedEggs = true }

	-- 1 + 2. Pets and growing eggs (hide contents inside these container folders)
	local function processContainer(container, skipOwnerCheck)
		if not container then return end
		for _, item in ipairs(container:GetChildren()) do
			hideModelParts(item, skipOwnerCheck)
		end
		container.ChildAdded:Connect(function(item)
			task.wait(0.1)
			hideModelParts(item, skipOwnerCheck)
		end)
	end

	for _, child in ipairs(Workspace:GetChildren()) do
		if PET_PARENT_NAMES[child.Name] or EGG_PARENT_NAMES[child.Name] then
			processContainer(child, true)
		end
	end

	-- 3. Floating money BillboardGuis (workspace + PlayerGui)
	local function hideMoneyGui(inst)
		if not inst:IsA("BillboardGui") then return end
		local n = inst.Name:lower()
		if n:find("money") or n:find("cash") or n:find("float") or n:find("popup") or n:find("earning") then
			pcall(function() inst.Enabled = false end)
		end
	end

	for _, inst in ipairs(Workspace:GetDescendants()) do
		hideMoneyGui(inst)
	end
	Workspace.DescendantAdded:Connect(function(inst)
		hideMoneyGui(inst)
	end)

	-- Hide PlayerGui money screens
	local pg = LocalPlayer:FindFirstChild("PlayerGui")
	if pg then
		local moneyScreen = pg:FindFirstChild("OfflineMoneyInPlot")
		if moneyScreen then pcall(function() moneyScreen.Enabled = false end) end
	end

	-- 4. WALL RIGHT + WALL LEFT (large walls between areas — huge triangle count)
	local function hideWalls()
		for _, obj in ipairs(Workspace:GetDescendants()) do
			if (obj.Name == "WALL RIGHT" or obj.Name == "WALL LEFT") and not isMine(obj) then
				if obj:IsA("Model") then
					hideModelParts(obj)
				elseif obj:IsA("BasePart") then
					hideBasePart(obj)
				end
			end
		end
	end
	hideWalls()
	Workspace.DescendantAdded:Connect(function(obj)
		if obj.Name == "WALL RIGHT" or obj.Name == "WALL LEFT" then
			task.wait(0.1)
			if obj:IsA("Model") then
				hideModelParts(obj)
			elseif obj:IsA("BasePart") then
				hideBasePart(obj)
			end
		end
	end)

	-- Periodic re-sweep every 15s (in case game re-adds items or resets transparency)
	task.spawn(function()
		while true do
			task.wait(15)
			pcall(function()
				for _, child in ipairs(Workspace:GetChildren()) do
					if PET_PARENT_NAMES[child.Name] or EGG_PARENT_NAMES[child.Name] then
						for _, item in ipairs(child:GetChildren()) do
							hideModelParts(item)
						end
					end
				end
				hideWalls()
			end)
		end
	end)
end)

local EggState = require(ReplicatedStorage.Client.EggState)
local AssetEarnings = require(ReplicatedStorage.Shared.Util.AssetEarnings)
local AssetItems = require(ReplicatedStorage.Shared.Util.AssetItems)
local AssetRoster = require(ReplicatedStorage.Client.AssetRoster)
local MutationsModule = require(ReplicatedStorage.Shared.Modules.Mutations)
local EggRecords = require(ReplicatedStorage.Shared.Util.EggRecords)
local Assets = require(ReplicatedStorage.Data.Assets)
local SaveModule = require(ReplicatedStorage.Shared.Save)

local function getMyOwnedEggs()
	local ownedData = EggState.SyncOwnedEggs()
	for _, entry in ipairs(ownedData) do
		if entry.OwnerUserId == LocalPlayer.UserId then
			return entry.Records
		end
	end
	return {}
end

------------------------------------------------------------
-- HipHub "Auto Treadmill On Return" toggle helpers
-- Shared between Auto Place and Auto Sell (both need to pause HIP
-- so the character doesn't get snapped back to the treadmill
-- mid-action).
------------------------------------------------------------
local function findHipToggle()
	local pg = LocalPlayer:FindFirstChild("PlayerGui")
	if not pg then return nil end
	-- Scan every ScreenGui, not just one named "HipHub". HipHub Lite (and
	-- possibly other forks) uses a different top-level name but keeps the
	-- same "Auto Treadmill On Return" label on the row.
	for _, gui in ipairs(pg:GetChildren()) do
		if gui:IsA("ScreenGui") then
			for _, d in ipairs(gui:GetDescendants()) do
				if d:IsA("TextLabel") and d.Text == "Auto Treadmill On Return" then
					local p = d.Parent
					local btn = p and p:FindFirstChildOfClass("TextButton")
					if btn then return btn end
				end
			end
		end
	end
	return nil
end

local function hipToggleIsOn(btn)
	local inner = btn and btn:FindFirstChild("Frame")
	return inner and inner.Position.X.Scale >= 0.5
end

-- Wrap a callback — HIP is already managed by setHipPause() refcount.
-- This wrapper just runs the function; the toggle callback already
-- called setHipPause("sell"/etc, true) before we get here.
local function withHipPaused(fn)
	return pcall(fn)
end

------------------------------------------------------------
-- Global HIP pause tracker
-- Any feature that needs HIP's "Auto Treadmill On Return" to STAY off
-- for its entire runtime (Auto Sell / Place / Mutate / Hatch) registers
-- itself here. Refcounted: HIP turns off on the first holder and turns
-- back on when the last holder releases.
--
-- withHipPaused() and Auto Place no longer flip HIP themselves —
-- all HIP control goes through setHipPause() to avoid race conditions
-- on cloud phones where duplicate flips cause the toggle to stick.
------------------------------------------------------------
local hipPauseHolders = {}

local function setHipToggleState(shouldBeOn)
	if not firesignal then return end
	for _ = 1, 5 do
		local b = findHipToggle()
		if not b then task.wait(0.5) continue end
		local isOn = hipToggleIsOn(b)
		if isOn == shouldBeOn then return end
		pcall(function() firesignal(b.Activated) end)
		task.wait(0.5)
	end
end

local function setHipPause(feature, hold)
	local wasEmpty = next(hipPauseHolders) == nil
	if hold then
		hipPauseHolders[feature] = true
	else
		hipPauseHolders[feature] = nil
	end
	local isEmpty = next(hipPauseHolders) == nil

	if wasEmpty and not isEmpty then
		task.spawn(setHipToggleState, false)  -- 0 -> 1 holders: turn HIP OFF
	elseif not wasEmpty and isEmpty then
		task.spawn(setHipToggleState, true)   -- 1 -> 0 holders: turn HIP ON
	end
end

------------------------------------------------------------
-- NaruUI Window (clean, status only -- no tabs visible)
------------------------------------------------------------
local Fluent = NaruUI.New({
	BrandColor = Color3.fromRGB(255, 214, 10),
	ConfigPrefix = "StealAnEgg",
})

local Window = Fluent:CreateWindow({
	Title = "NaruHub | StealAnEgg",
	Badge = "PREMIUM " .. VERSION,
	TabWidth = 0,
	Size = UDim2.fromOffset(380, 400),
	AutoStartMinimized = false,
})

do
	local huiOk, huiResult = false, nil
	if gethui then huiOk, huiResult = pcall(gethui) end
	local hui = (huiOk and huiResult) or game:GetService("CoreGui")
	for _, o in ipairs(hui:GetChildren()) do
		if o.Name == "StealAnEggMinBtn" or o.Name == "StealAnEggLauncher" or o.Name == "StealAnEggDragOverlay" then
			pcall(function() o:Destroy() end)
		end
	end

	if Fluent.GUI then Fluent.GUI.DisplayOrder = 999999 end

	local lsg = Instance.new("ScreenGui")
	lsg.Name = "StealAnEggLauncher"
	lsg.ResetOnSpawn = false
	lsg.IgnoreGuiInset = true
	lsg.DisplayOrder = 2000000000
	lsg.Enabled = true
	pcall(function() lsg.Parent = hui end)
	if not lsg.Parent then
		lsg.Parent = LocalPlayer:WaitForChild("PlayerGui")
	end

	local overlaySG = Instance.new("ScreenGui")
	overlaySG.Name = "StealAnEggDragOverlay"
	overlaySG.ResetOnSpawn = false
	overlaySG.IgnoreGuiInset = true
	overlaySG.DisplayOrder = 2000000001
	overlaySG.Enabled = false
	overlaySG.Parent = lsg.Parent

	local overlay = Instance.new("Frame")
	overlay.Size = UDim2.fromScale(1, 1)
	overlay.BackgroundTransparency = 1
	overlay.Active = true
	overlay.Parent = overlaySG

	local logoBtn = Instance.new("ImageButton")
	logoBtn.Name = "Logo"
	logoBtn.Size = UDim2.fromOffset(42, 42)
	logoBtn.Position = UDim2.fromOffset(4, 88)
	logoBtn.BackgroundColor3 = Color3.fromRGB(6, 6, 7)
	logoBtn.BackgroundTransparency = 0.02
	logoBtn.AutoButtonColor = false
	logoBtn.Active = true
	logoBtn.Image = ""
	logoBtn.Parent = lsg

	Instance.new("UICorner", logoBtn).CornerRadius = UDim.new(1, 0)
	local logoStroke = Instance.new("UIStroke")
	logoStroke.Color = Color3.fromRGB(255, 200, 0)
	logoStroke.Thickness = 1.5
	logoStroke.Parent = logoBtn

	local lbl = Instance.new("TextLabel")
	lbl.BackgroundTransparency = 1
	lbl.Size = UDim2.fromScale(1, 1)
	lbl.Font = Enum.Font.GothamBold
	lbl.TextSize = 30
	lbl.TextColor3 = Color3.fromRGB(255, 255, 255)
	lbl.Text = "N"
	lbl.Parent = logoBtn

	local dragging, dragStart, startPos, movedFar = false, nil, nil, false
	logoBtn.InputBegan:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1
			or input.UserInputType == Enum.UserInputType.Touch then
			dragging = true
			movedFar = false
			dragStart = input.Position
			startPos = logoBtn.Position
			overlaySG.Enabled = true
		end
	end)
	overlay.InputChanged:Connect(function(input)
		if dragging and (input.UserInputType == Enum.UserInputType.MouseMovement
			or input.UserInputType == Enum.UserInputType.Touch) then
			local delta = input.Position - dragStart
			if delta.Magnitude > 4 then movedFar = true end
			logoBtn.Position = UDim2.new(
				startPos.X.Scale, startPos.X.Offset + delta.X,
				startPos.Y.Scale, startPos.Y.Offset + delta.Y
			)
		end
	end)
	overlay.InputEnded:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1
			or input.UserInputType == Enum.UserInputType.Touch then
			if dragging and not movedFar then
				if Fluent.GUI and Fluent.GUI.Enabled then
					if Window.Minimize then Window.Minimize() end
				else
					if Window.Restore then Window.Restore() end
				end
			end
			dragging = false
			overlaySG.Enabled = false
		end
	end)
end

local StatusTab = Window:AddTab({ Title = "" })
local section = StatusTab:AddSection(LocalPlayer.Name, { NoCollapse = true })

local usernamePara = section:AddParagraph({
	Title = "Username",
	Content = LocalPlayer.Name,
	ContentSize = 14,
	Center = true,
})

do
	local Players = game:GetService("Players")
	local myName = LocalPlayer.Name
	-- Extract the alphabetic prefix, ignoring digits at the end.
	-- e.g. "BlekokGong160" -> "BlekokGong", "Test123abc456" -> "Test"
	local myPrefix = myName:match("^(%a+)")

	local function refreshUsernameList()
		if not myPrefix or #myPrefix < 3 then
			usernamePara:SetContent(myName)
			return
		end
		local matches = {}
		for _, p in ipairs(Players:GetPlayers()) do
			local prefix = p.Name:match("^(%a+)")
			if prefix and prefix == myPrefix and p.Name ~= myName then
				table.insert(matches, p.Name)
			end
		end
		if #matches == 0 then
			usernamePara:SetContent(myName)
			return
		end
		table.insert(matches, 1, myName)
		table.sort(matches)
		usernamePara:SetContent(table.concat(matches, "\n"))
	end

	Players.PlayerAdded:Connect(function() task.wait(1) refreshUsernameList() end)
	Players.PlayerRemoving:Connect(function() task.wait(0.5) refreshUsernameList() end)
	-- Refresh periodically in case initial scan missed late-joining players
	task.spawn(function()
		task.wait(2)
		refreshUsernameList()
		while not Fluent.Unloaded and Fluent.GUI and Fluent.GUI.Parent do
			task.wait(30)
			refreshUsernameList()
		end
	end)
end

local monitorPara = section:AddParagraph({
	Title = "Status",
	Content = "Starting...",
	ContentSize = 14,
	Center = true,
})

local AUTO_SELL_TIER1_RATE = 3_000_000_000
local AUTO_SELL_TIER2_RATE = 5_000_000_000
local AUTO_SELL_RARITIES = { "Common", "Uncommon", "Rare", "Epic", "Mythic", "Legendary", "Cosmic", "Eternal", "Titan" }
local autoSellEnabled = false
section:AddToggle("AutoSellToggle", {
	Title = "Sell Auto (< 3B skip Divine, < 5B skip Eternal/Divine)",
	Default = false,
	Callback = function(val)
		autoSellEnabled = val
		setHipPause("sell", val)
		task.spawn(function()
			local Remotes = require(ReplicatedStorage.Shared.Remotes)
			pcall(function()
				Remotes.Haul.WriteAutoSell:InvokeServer(val and AUTO_SELL_RARITIES or {})
			end)
		end)
	end,
})

-- Auto Place is one-shot per toggle activation:
--   ON  -> wait 10s (let HIP settle) then run ONE pass, then rest
--   OFF -> stop rest state, next ON will fire another pass
local autoPlaceEnabled = false
local autoPlaceTrigger = 0
section:AddToggle("AutoPlaceToggle", {
	Title = "Place Egg Auto (1x)",
	Default = false,
	Callback = function(val)
		autoPlaceEnabled = val
		setHipPause("place", val)
		if val then
			autoPlaceTrigger = autoPlaceTrigger + 1
		end
	end,
})

local autoPlaceDivineEnabled = false
local autoPlaceDivineTrigger = 0
section:AddToggle("AutoPlaceDivineToggle", {
	Title = "Place Egg Divine Only (terbesar → terkecil)",
	Default = false,
	Callback = function(val)
		autoPlaceDivineEnabled = val
		setHipPause("placeDivine", val)
		if val then
			autoPlaceDivineTrigger = autoPlaceDivineTrigger + 1
		end
	end,
})

local autoMutationEggEnabled = false
section:AddToggle("AutoMutationEggToggle", {
	Title = "Mutate Egg Auto (Plot, highest b/s first)",
	Default = false,
	Callback = function(val)
		autoMutationEggEnabled = val
		setHipPause("mutate", val)
	end,
})

local autoHatchEnabled = false
local autoHatchSignal = Instance.new("BindableEvent")
section:AddToggle("AutoHatchToggle", {
	Title = "Hatch Auto",
	Default = false,
	Callback = function(val)
		autoHatchEnabled = val
		setHipPause("hatch", val)
		if val and autoHatchSignal then
			autoHatchSignal:Fire()
		end
	end,
})

local disableHopTeleport = false
section:AddToggle("DisableHopTeleport", {
	Title = "Disable Teleport (Hop Server)",
	Default = false,
	Callback = function(val) disableHopTeleport = val end,
})

section:AddButton({
	Title = "Hop ke Server Sepi",
	Callback = function()
		if disableHopTeleport then return end
		monitorPara:SetContent("Mencari server sepi...")
		task.spawn(function()
			local ok, bestJobId, bestPlayers = pcall(function()
				local cursor = ""
				local bId = nil
				local bPlayers = math.huge
				local myJobId = game.JobId

				for _ = 1, 5 do
					local url = "https://games.roblox.com/v1/games/" .. game.PlaceId .. "/servers/Public?sortOrder=Asc&limit=100"
					if cursor and cursor ~= "" then
						url = url .. "&cursor=" .. cursor
					end

					local res = request({ Url = url, Method = "GET" })
					if not res or not res.Body then break end

					local data = HttpService:JSONDecode(res.Body)
					if not data or not data.data then break end

					for _, server in ipairs(data.data) do
						if server.playing and server.playing < bPlayers and server.id ~= myJobId then
							bPlayers = server.playing
							bId = server.id
						end
					end

					cursor = data.nextPageCursor
					if not cursor or cursor == "" then break end
					task.wait(0.5)
				end

				return bId, bPlayers
			end)

			if ok and bestJobId then
				monitorPara:SetContent("Server sepi: " .. tostring(bestPlayers) .. " players. Teleporting...")
				pcall(function()
					TeleportService:TeleportToPlaceInstance(game.PlaceId, bestJobId, LocalPlayer)
				end)
			else
				monitorPara:SetContent("Gagal cari server sepi")
			end
		end)
	end,
})

-- Manual leave button: click to kick this clone back to Roblox home.
-- Only fires on a deliberate click, never on its own -- no auto-leave path
-- lives in this script (rapid Kick+rejoin cascades trigger the Roblox
-- Funcaptcha and BAC anti-cheat, so we keep the only leave route the
-- operator can take from the dashboard via Siap Jual).
section:AddButton({
	Title = "Leave Game (balik ke Roblox home)",
	Callback = function()
		pcall(function()
			LocalPlayer:Kick("Leave via NaruHub")
		end)
	end,
})

Window:SelectTab(1)


------------------------------------------------------------
-- Data collection functions
------------------------------------------------------------
local function getRarity(category)
	local cfg = Assets.Directory[category]
	if cfg and cfg.Rarity and cfg.Rarity.DisplayName then
		return cfg.Rarity.DisplayName
	end
	return nil
end

local function getTextureId(category)
	local cfg = Assets.Directory[category]
	if cfg and cfg.Icon then
		return tostring(cfg.Icon)
	end
	return nil
end

local function getMutationsForUid(uid)
	if not uid then return {} end
	local ok, result = pcall(function()
		local snap = SaveModule.Peek()
		if snap and snap.Inventory and snap.Inventory[uid] then
			return snap.Inventory[uid].Mutations or {}
		end
		return {}
	end)
	return (ok and type(result) == "table") and result or {}
end

local function collectBackpackPets()
	local backpack = LocalPlayer:FindFirstChildOfClass("Backpack")
	local pets = {}
	if not backpack then
		return pets
	end
	for _, tool in ipairs(backpack:GetChildren()) do
		if tool:GetAttribute("ItemType") == "Asset" then
			local category = tool:GetAttribute("Category")
			local scale = tool:GetAttribute("Scale") or 1
			local mutations = getMutationsForUid(tool:GetAttribute("UID"))
			local rate = 0
			pcall(function()
				rate = AssetEarnings.RatePerSecond({
					Category = category,
					Scale = scale,
					Mutations = mutations,
				})
			end)
			local weight = 0
			pcall(function()
				weight = AssetItems.WeightKg({
					Category = category,
					Scale = scale,
					Mutations = mutations,
				})
			end)
			local displayName = tool:GetAttribute("DisplayName") or tool.Name
			displayName = displayName:gsub("%s*%([^%)]*[Kk][Gg][^%)]*%)%s*$", "")
			table.insert(pets, {
				uid = tool:GetAttribute("UID"),
				name = displayName,
				category = category,
				mutations = mutations,
				rate = rate,
				weight = weight,
				rarity = getRarity(category),
				textureId = getTextureId(category),
			})
		end
	end
	return pets
end

local function collectActivePets()
	local pets = {}
	local records = AssetRoster.ReadOwnerPen(LocalPlayer.UserId)
	for _, rec in pairs(records) do
		local item = rec.ItemData
		if item then
			local weight = 0
			pcall(function()
				weight = AssetItems.WeightKg(item)
			end)
			table.insert(pets, {
				uid = rec.UID,
				name = item.Category,
				category = item.Category,
				mutations = item.Mutations or {},
				rate = rec.MoneyPerSecond or 0,
				weight = weight,
				rarity = getRarity(item.Category),
				textureId = getTextureId(item.Category),
			})
		end
	end
	table.sort(pets, function(a, b)
		return (a.rate or 0) > (b.rate or 0)
	end)
	return pets
end

local function excludeActiveFromBackpack(backpackPets, activePets)
	local activeUids = {}
	for _, p in ipairs(activePets) do
		if p.uid then
			activeUids[p.uid] = true
		end
	end
	local result = {}
	for _, p in ipairs(backpackPets) do
		if not p.uid or not activeUids[p.uid] then
			table.insert(result, p)
		end
	end
	return result
end

local function collectGrowingEggs()
	local records = getMyOwnedEggs()
	local now = Workspace:GetServerTimeNow()
	local eggs = {}
	for uid, rec in pairs(records) do
		if rec.Placement ~= nil then
			local speed = rec.GrowthSpeedMultiplier or 1
			local nightCredit = 0
			pcall(function()
				nightCredit = EggRecords.CurrentNightCredit(rec, now, speed)
			end)
			local remaining = 0
			pcall(function()
				remaining = EggRecords.GrowthSecondsRemaining(rec, now, speed, nightCredit, LocalPlayer)
			end)
			local ready = remaining <= 0
			local weight = 0
			pcall(function()
				weight = AssetItems.WeightKg({
					Category = rec.AssetCategory,
					Scale = rec.AssetScale or 1,
					Mutations = rec.Mutations or {},
				})
			end)
			local rate = 0
			pcall(function()
				rate = AssetEarnings.RatePerSecond({
					Category = rec.AssetCategory,
					Scale = rec.AssetScale or 1,
					Mutations = rec.Mutations or {},
				})
			end)
			table.insert(eggs, {
				uid = uid,
				category = rec.AssetCategory,
				mutations = rec.Mutations or {},
				remainingSeconds = math.max(0, math.floor(remaining)),
				ready = ready,
				weight = weight,
				rate = rate,
				rarity = getRarity(rec.AssetCategory),
				textureId = getTextureId(rec.AssetCategory),
			})
		end
	end
	table.sort(eggs, function(a, b)
		return a.remainingSeconds < b.remainingSeconds
	end)
	return eggs
end

local function collectBackpackEggs()
	local records = getMyOwnedEggs()
	local eggs = {}
	for uid, rec in pairs(records) do
		if rec.Placement == nil then
			local weight = 0
			pcall(function()
				weight = AssetItems.WeightKg({
					Category = rec.AssetCategory,
					Scale = rec.AssetScale or 1,
					Mutations = rec.Mutations or {},
				})
			end)
			local rate = 0
			pcall(function()
				rate = AssetEarnings.RatePerSecond({
					Category = rec.AssetCategory,
					Scale = rec.AssetScale or 1,
					Mutations = rec.Mutations or {},
				})
			end)
			table.insert(eggs, {
				uid = uid,
				category = rec.AssetCategory,
				mutations = rec.Mutations or {},
				weight = weight,
				rate = rate,
				rarity = getRarity(rec.AssetCategory),
				textureId = getTextureId(rec.AssetCategory),
			})
		end
	end
	table.sort(eggs, function(a, b)
		return (a.rate or 0) > (b.rate or 0)
	end)
	return eggs
end

local function parseSuffixedNumber(raw)
	if type(raw) == "number" then return raw end
	if type(raw) ~= "string" then return nil end
	local cleaned = raw:gsub("[^%d%.%a]", "")
	local num, suffix = cleaned:match("^([%d%.]+)(%a*)$")
	if not num then return nil end
	local multipliers = {[""] = 1, K = 1e3, M = 1e6, B = 1e9, T = 1e12, Qa = 1e15, Qi = 1e18}
	return (tonumber(num) or 0) * (multipliers[suffix] or 1)
end

local function collectAccountStats()
	local runSpeed, moneyPerSecond
	local leaderstats = LocalPlayer:FindFirstChild("leaderstats")
	if leaderstats then
		local speedValue = leaderstats:FindFirstChild("Speed")
		if speedValue then
			runSpeed = parseSuffixedNumber(speedValue.Value)
		end
		local moneyValue = leaderstats:FindFirstChild("Money/s")
		if moneyValue then
			moneyPerSecond = parseSuffixedNumber(moneyValue.Value)
		end
	end
	pcall(function()
		if not moneyPerSecond or moneyPerSecond == 0 then
			local attr = LocalPlayer:GetAttribute("MoneyPerSecond")
			if type(attr) == "number" and attr > 0 then moneyPerSecond = attr end
		end
	end)

	local kandangLevel, treadmillLevel, currentMoney
	local maxTreadmillLevel, maxKandangLevel
	pcall(function()
		local stats = SaveModule.Peek()
		if stats then
			kandangLevel = stats.BaseUpgradeLevel
			treadmillLevel = stats.TreadmillUpgradeLevel
			currentMoney = stats.Money
		end
		local Treadmills = require(ReplicatedStorage.Data.Treadmills)
		local tmDir = Treadmills.Directory or Treadmills
		local tmMax = 0
		for k, v in pairs(tmDir) do
			local lvl = type(v) == "table" and v.UpgradeLevel
			if type(lvl) == "number" and lvl > tmMax then tmMax = lvl end
		end
		if tmMax > 0 then maxTreadmillLevel = tmMax end
		local Bases = require(ReplicatedStorage.Data.Bases)
		local baseDir = Bases.Directory or Bases
		local baseMax = 0
		for k, v in pairs(baseDir) do
			local lvl = type(v) == "table" and v.UpgradeLevel
			if type(lvl) == "number" and lvl > baseMax then baseMax = lvl end
		end
		if baseMax > 0 then maxKandangLevel = baseMax end
	end)

	return runSpeed, moneyPerSecond, kandangLevel, treadmillLevel, currentMoney, maxTreadmillLevel, maxKandangLevel
end

------------------------------------------------------------
-- Helpers
------------------------------------------------------------
local function splitComma(text)
	local out = {}
	for part in text:gmatch("[^,]+") do
		local trimmed = part:match("^%s*(.-)%s*$")
		if trimmed ~= "" then
			table.insert(out, trimmed)
		end
	end
	return out
end

local function formatRupiah(n)
	n = math.floor(n + 0.5)
	local s = tostring(math.abs(n))
	local reversed = s:reverse():gsub("(%d%d%d)", "%1."):reverse()
	reversed = reversed:gsub("^%.", "")
	return "Rp " .. (n < 0 and "-" or "") .. reversed
end

local HARGA_PER_B = 5
local DEFAULT_CHECKLIST = splitComma("Data Polos, No Topi, No Sum")
local MAX_EQUIP_PETS = 17
local POTENSI_EQUIP = 20

local function computeAutoPrice(petPool)
	local totalRate = 0
	for i = 1, math.min(POTENSI_EQUIP, #petPool) do
		totalRate += (petPool[i].rate or 0)
	end
	if totalRate <= 0 then
		return ""
	end
	return formatRupiah((totalRate / 1e9) * HARGA_PER_B * 1000)
end

------------------------------------------------------------
-- Report to monitor (dashboard)
------------------------------------------------------------
local function reportToMonitor()
	local ok, err = pcall(function()
		local activePets = collectActivePets()
		local allPets = excludeActiveFromBackpack(collectBackpackPets(), activePets)
		local growingEggs = collectGrowingEggs()
		local backpackEggs = collectBackpackEggs()
		local runSpeed, moneyPerSecond, kandangLevel, treadmillLevel, currentMoney, maxTreadmillLevel, maxKandangLevel = collectAccountStats()

		local incomeEggBackpack = 0
		for _, e in ipairs(backpackEggs) do
			incomeEggBackpack += (e.rate or 0)
		end
		local incomeEggSedangTumbuh = 0
		for _, e in ipairs(growingEggs) do
			incomeEggSedangTumbuh += (e.rate or 0)
		end

		local petPool = {}
		for _, p in ipairs(activePets) do table.insert(petPool, p) end
		for _, p in ipairs(allPets) do table.insert(petPool, p) end
		for _, e in ipairs(growingEggs) do table.insert(petPool, e) end
		for _, e in ipairs(backpackEggs) do table.insert(petPool, e) end
		table.sort(petPool, function(a, b) return (a.rate or 0) > (b.rate or 0) end)

		local incomeAktif = 0
		for i = 1, math.min(MAX_EQUIP_PETS, #petPool) do
			incomeAktif += (petPool[i].rate or 0)
		end

		local highValuePetTotal = 0
		for _, p in ipairs(petPool) do
			if (p.rate or 0) >= 1e9 then highValuePetTotal += p.rate end
		end

		local topPets = {}
		for i = 1, math.min(3, #petPool) do
			local p = petPool[i]
			table.insert(topPets, {
				name = p.name or p.category,
				category = p.category,
				mutations = p.mutations or {},
				rate = p.rate or 0,
				rarity = p.rarity,
				textureId = p.textureId,
			})
		end

		local activeLimit = 0
		pcall(function() activeLimit = AssetRoster.ReadWearLimit() end)
		local incomePotensi = 0
		for i = 1, math.min(POTENSI_EQUIP, #petPool) do
			incomePotensi += (petPool[i].rate or 0)
		end
		local autoPrice = computeAutoPrice(petPool)

		local bossToken = 0
		local mutationToken = 0
		local scrambleToken = 0
		local nitroToken = 0
		local spectralToken = 0
		local alienToken = 0
		local allMutationTokens = {}
		local equippedTrail = ""
		pcall(function()
			local s = SaveModule.Peek()
			if not s then return end
			bossToken = tonumber(s.BossTokens) or 0
			equippedTrail = tostring(s.EquippedTrail or s.TrailEquipped or "")
		end)
		pcall(function()
			local TOKEN_MAP = {
				Boss = "mutationToken",
				Scrambled = "scrambleToken",
				Nitro = "nitroToken",
				Spectral = "spectralToken",
				Alien = "alienToken",
			}
			local containers = { LocalPlayer:FindFirstChildOfClass("Backpack"), LocalPlayer.Character }
			for _, container in ipairs(containers) do
				if container then
					for _, tool in ipairs(container:GetChildren()) do
						if tool:IsA("Tool") and tool:GetAttribute("ItemType") == "MutationConsumable" then
							local uses = tonumber(tool:GetAttribute("Uses")) or 0
							local mutId = tool:GetAttribute("MutationId")
							if mutId == "Boss" then
								mutationToken = mutationToken + uses
							elseif mutId == "Scrambled" then
								scrambleToken = scrambleToken + uses
							elseif mutId == "Nitro" then
								nitroToken = nitroToken + uses
							elseif mutId == "Spectral" then
								spectralToken = spectralToken + uses
							elseif mutId == "Alien" then
								alienToken = alienToken + uses
							end
							if mutId then
								allMutationTokens[mutId] = (allMutationTokens[mutId] or 0) + uses
							end
						end
					end
				end
			end
		end)

		local fullData = {
			title = "Jual Akun GACOR",
			badge = "AKUN DATPOL",
			checklist = DEFAULT_CHECKLIST,
			price = "",
			suggestedPrice = autoPrice,
			webhookUrl = "",
			allPets = allPets,
			activePets = activePets,
			activeLimit = activeLimit,
			growingEggs = growingEggs,
			backpackEggs = backpackEggs,
			runSpeed = runSpeed,
			totalMoneyPerSecond = moneyPerSecond,
			currentMoney = currentMoney,
			kandangLevel = kandangLevel,
			treadmillLevel = treadmillLevel,
			maxTreadmillLevel = maxTreadmillLevel,
			maxKandangLevel = maxKandangLevel,
			trail = equippedTrail,
			scrambleToken = scrambleToken,
			nitroToken = nitroToken,
			spectralToken = spectralToken,
			alienToken = alienToken,
			allMutationTokens = allMutationTokens,
			ownerFacebook = "Putra Ramadhan",
			sourceAccount = LocalPlayer.Name,
		}

		local payload = {
			sourceAccount = LocalPlayer.Name,
			money = currentMoney,
			speed = runSpeed,
			income = moneyPerSecond,
			incomeAktif = incomeAktif,
			incomePotensi = incomePotensi,
			incomeEggBackpack = incomeEggBackpack,
			incomeEggSedangTumbuh = incomeEggSedangTumbuh,
			highValuePetTotal = highValuePetTotal,
			kandangLevel = kandangLevel,
			treadmillLevel = treadmillLevel,
			maxTreadmillLevel = maxTreadmillLevel,
			maxKandangLevel = maxKandangLevel,
			petsCount = #allPets + #activePets,
			stolenCount = #backpackEggs,
			bossToken = bossToken,
			mutationToken = mutationToken,
			scrambleToken = scrambleToken,
			nitroToken = nitroToken,
			spectralToken = spectralToken,
			alienToken = alienToken,
			allMutationTokens = allMutationTokens,
			topPets = topPets,
			trail = equippedTrail,
			fullData = fullData,
		}

		local body = HttpService:JSONEncode(payload)
		local reqUrl = SERVER_BASE_URL .. "/api/monitor"
		local okReq, res = pcall(function()
			return request({
				Url = reqUrl,
				Method = "POST",
				Headers = {
					["Content-Type"] = "application/json",
					["X-Device-Id"] = DEVICE_ID,
					["X-Access-Key"] = ACCESS_KEY_USED,
				},
				Body = body,
			})
		end)
		if okReq and res then
			logRequest("monitor", reqUrl, "POST", res.StatusCode, res.Body, nil, "accessKey=" .. redactKey(ACCESS_KEY_USED))
			-- Dashboard "Siap Jual": monitor-side sets forSale=true in Redis
			-- for this account; the /api/monitor response echoes it back and
			-- we leave the game (kick returns the client to Roblox home).
			pcall(function()
				local body = res.Body
				if type(body) == "string" and body ~= "" then
					local okDec, data = pcall(function()
						return HttpService:JSONDecode(body)
					end)
					if okDec and type(data) == "table" and data.forSale == true then
						LocalPlayer:Kick("Siap Jual")
					end
				end
			end)
		else
			logRequest("monitor", reqUrl, "POST", nil, nil, res, "accessKey=" .. redactKey(ACCESS_KEY_USED))
		end
	end)
	return ok, err
end

------------------------------------------------------------
-- Auto Upgrade Kandang & Treadmill (no UI, runs forever)
------------------------------------------------------------
task.spawn(function()
	local BaseUpgrade = require(ReplicatedStorage.Client.BaseUpgrade)
	local Treadmills = require(ReplicatedStorage.Data.Treadmills)
	local TmRemotes = require(ReplicatedStorage.Shared.Remotes)

	while not Fluent.Unloaded and Fluent.GUI and Fluent.GUI.Parent do
		pcall(function()
			local stats = SaveModule.Peek()
			local tmLevel = stats.TreadmillUpgradeLevel or 0
			local nextTm = Treadmills.GetByUpgradeLevel(tmLevel + 1)
			local tmMaxed = nextTm == nil

			if not tmMaxed then
				if (stats.Money or 0) >= (nextTm.Price or math.huge) then
					-- AskTierRaise server-side does osyrisrblx_t string type
					-- check on arg[1]; passing nil throws and pcall eats it
					-- silently. The arg is the treadmill's internal id.
					TmRemotes.Treadmill.AskTierRaise:InvokeServer(nextTm._id)
				end
			else
				local nextLevel, config = BaseUpgrade.ResolveNextTier(stats)
				if nextLevel and config and BaseUpgrade.IsNextTierAffordable(stats) then
					BaseUpgrade.PurchaseNextTier()
				end
			end
		end)
		task.wait(5)
	end
end)

------------------------------------------------------------
-- Auto Buy Trail Shop (no UI, runs forever)
-- Fully data-driven: reads Trails.Directory every tick, so any trail
-- the game adds later gets bought automatically without a script update.
------------------------------------------------------------
task.spawn(function()
	local Remotes = require(ReplicatedStorage.Shared.Remotes)
	local Trails = require(ReplicatedStorage.Data.Trails)

	while not Fluent.Unloaded and Fluent.GUI and Fluent.GUI.Parent do
		pcall(function()
			local data = SaveModule.Peek()
			local inv = data.TrailInventory or {}
			local sortedKeys = {}
			for key, cfg in pairs(Trails.Directory) do
				if cfg.DisplayInShop and cfg.Price and not inv[key] then
					table.insert(sortedKeys, key)
				end
			end
			table.sort(sortedKeys, function(a, b)
				return Trails.Directory[a].Price < Trails.Directory[b].Price
			end)
			for _, key in ipairs(sortedKeys) do
				local cfg = Trails.Directory[key]
				data = SaveModule.Peek()
				if not (data.TrailInventory or {})[key] and (data.Money or 0) >= cfg.Price then
					pcall(function()
						Remotes.Trailwear.AskPurchase:InvokeServer(key)
					end)
					task.wait(0.5)
				end
			end
		end)
		task.wait(3)
	end
end)


------------------------------------------------------------
-- Auto Mutation Egg
-- For each placed egg (highest b/s first):
--   1. Determine which mutation is needed (Scrambled first, then Boss, then Nitro)
--   2. Equip the matching token from Backpack
--   3. Teleport to the egg model in PlacedEggRenders
--   4. Apply mutation, retry until success (10% chance)
--   5. If token runs out, swap to the next type
-- Skips eggs that already have all three mutations.
------------------------------------------------------------
task.spawn(function()
	local Remotes = require(ReplicatedStorage.Shared.Remotes)
	local myUserId = tostring(LocalPlayer.UserId)

	local function findEggModel(uid)
		local renders = Workspace:FindFirstChild("PlacedEggRenders")
		if renders then
			return renders:FindFirstChild(myUserId .. "_" .. uid)
		end
		return nil
	end

	local function teleportToEgg(model)
		local part = model.PrimaryPart or model:FindFirstChildWhichIsA("BasePart")
		if not part then return end
		local char = LocalPlayer.Character
		local hrp = char and char:FindFirstChild("HumanoidRootPart")
		if hrp then
			hrp.CFrame = part.CFrame + Vector3.new(0, 3, 0)
		end
	end

	local function findMutationTool(mutationId)
		local containers = { LocalPlayer:FindFirstChildOfClass("Backpack"), LocalPlayer.Character }
		for _, container in ipairs(containers) do
			if container then
				for _, tool in ipairs(container:GetChildren()) do
					if tool:IsA("Tool")
						and tool:GetAttribute("ItemType") == "MutationConsumable"
						and tool:GetAttribute("MutationId") == mutationId then
						return tool
					end
				end
			end
		end
		return nil
	end

	local function equipTool(tool)
		local char = LocalPlayer.Character
		if not char then return end
		local humanoid = char:FindFirstChildOfClass("Humanoid")
		if humanoid then
			humanoid:EquipTool(tool)
		end
	end

	local function hasMutation(rec, name)
		if type(rec.Mutations) ~= "table" then return false end
		for _, m in pairs(rec.Mutations) do
			if m == name then return true end
		end
		return false
	end

	while not Fluent.Unloaded and Fluent.GUI and Fluent.GUI.Parent do
		if autoMutationEggEnabled then
			pcall(function()
				local stats = SaveModule.Peek()

				-- Dynamically scan all MutationConsumable tools we own.
				-- Known tokens in priority order; any new token type is
				-- picked up automatically and appended after these.
				local KNOWN_ORDER = { "Scrambled", "Boss", "Nitro", "Spectral", "Alien", "DarkMatter" }
				local ownedTokens = {}
				local ownedSet = {}
				pcall(function()
					local containers = { LocalPlayer:FindFirstChildOfClass("Backpack"), LocalPlayer.Character }
					for _, container in ipairs(containers) do
						if container then
							for _, tool in ipairs(container:GetChildren()) do
								if tool:IsA("Tool") and tool:GetAttribute("ItemType") == "MutationConsumable" then
									local mutId = tool:GetAttribute("MutationId")
									if mutId and not ownedSet[mutId] then
										ownedSet[mutId] = true
									end
								end
							end
						end
					end
				end)
				for _, id in ipairs(KNOWN_ORDER) do
					if ownedSet[id] then
						table.insert(ownedTokens, id)
						ownedSet[id] = nil
					end
				end
				for id in pairs(ownedSet) do
					table.insert(ownedTokens, id)
				end
				if #ownedTokens == 0 then return end

				local candidates = {}
				for uid, rec in pairs(stats.EggInventory or {}) do
					if type(rec) == "table" and rec.Placement ~= nil then
						local canApplyAny = false
						for _, tokenId in ipairs(ownedTokens) do
							if not hasMutation(rec, tokenId) then
								canApplyAny = true
								break
							end
						end
						if canApplyAny then
							local rate = 0
							pcall(function()
								rate = AssetEarnings.RatePerSecond({
									Category = rec.AssetCategory,
									Scale = rec.AssetScale or 1,
									Mutations = rec.Mutations or {},
								})
							end)
							table.insert(candidates, { uid = uid, rate = rate, rec = rec })
						end
					end
				end
				table.sort(candidates, function(a, b) return a.rate > b.rate end)
				if #candidates == 0 then return end

				for _, pet in ipairs(candidates) do
					if not autoMutationEggEnabled then break end

					local eggModel = findEggModel(pet.uid)
					if eggModel then
						teleportToEgg(eggModel)
						task.wait(1)
					end

					local mutationsToApply = {}
					for _, tokenId in ipairs(ownedTokens) do
						if not hasMutation(pet.rec, tokenId) then
							table.insert(mutationsToApply, tokenId)
						end
					end

					for _, targetMut in ipairs(mutationsToApply) do
						if not autoMutationEggEnabled then break end

						-- No fallback: if we don't have the token for THIS
						-- mutation, skip it. Using the wrong token on a pet
						-- that already has that mutation makes the server
						-- return Mutated=false forever, so we'd get stuck.
						local tool = findMutationTool(targetMut)
						if not tool then
							continue
						end

						equipTool(tool)
						task.wait(0.5)

						while autoMutationEggEnabled do
							tool = findMutationTool(targetMut)
							if not tool then break end  -- ran out mid-retry

							local result
							pcall(function()
								result = Remotes.BossMastery.AskUseMutationConsumable:InvokeServer(pet.uid)
							end)
							if type(result) == "table" and result.Mutated then
								break
							end
							task.wait(1)  -- fast retry: 10%/tick → avg ~10s
						end
					end
				end
			end)
		end
		task.wait(5)
	end
end)


------------------------------------------------------------
-- Auto Close Event Popup (no UI, runs forever)
-- Roblox Experience Events popup ("Join Event -- SAMMY IS COMING" with a
-- "Notify Me" button) sits on top of the game and interrupts farming when
-- Sammy or another event NPC is about to arrive. Nuke it the instant it
-- appears. Matches STRICTLY on the popup's own texts so no other game
-- popup is touched:
--   - a TextButton whose text is exactly "Notify Me", or
--   - a TextLabel whose text is exactly "Join Event"
------------------------------------------------------------
task.spawn(function()
	local TRIGGER_BUTTONS = { ["Notify Me"] = true, ["Notifikasikan Saya"] = true }
	local TRIGGER_LABELS  = { ["Join Event"] = true, ["Bergabung ke Acara"] = true }

	local function isTriggerText(obj)
		if obj:IsA("TextButton") and TRIGGER_BUTTONS[tostring(obj.Text or "")] then return true end
		if obj:IsA("TextLabel") and TRIGGER_LABELS[tostring(obj.Text or "")] then return true end
		return false
	end

	-- Walk up from the trigger to the outermost container whose parent is a
	-- service root (CoreGui/PlayerGui). Never touch our own UI or the game's
	-- CutsceneUI.
	local function killPopupFor(node)
		local top = node
		while top and top.Parent do
			local parent = top.Parent
			if parent == game or parent.ClassName == "CoreGui" or parent.ClassName == "PlayerGui"
				or parent.Name == "CoreGui" or parent.Name == "PlayerGui" then
				break
			end
			top = parent
		end
		if not top or not top.Parent then return false end
		local n = top.Name:lower()
		if n:find("naru") or n:find("fluent") or n == "cutsceneui" then return false end
		return (pcall(function() top:Destroy() end))
	end

	local function scanAndClose(root)
		if not root then return end
		local killed = {}
		local ok, descs = pcall(function() return root:GetDescendants() end)
		if not ok or type(descs) ~= "table" then return end
		for _, d in ipairs(descs) do
			if d.Parent and isTriggerText(d) then
				local top = d
				while top and top.Parent do
					local parent = top.Parent
					if parent == game or parent.ClassName == "CoreGui" or parent.ClassName == "PlayerGui"
						or parent.Name == "CoreGui" or parent.Name == "PlayerGui" then
						break
					end
					top = parent
				end
				if top and top.Parent and not killed[top] then
					killed[top] = true
					killPopupFor(d)
				end
			end
		end
	end

	local pg = LocalPlayer:FindFirstChildOfClass("PlayerGui") or LocalPlayer:WaitForChild("PlayerGui")
	local cg
	pcall(function() cg = game:GetService("CoreGui") end)

	-- Reactive: kill the moment the popup lands
	local function attachWatcher(root)
		if not root then return end
		pcall(function()
			root.DescendantAdded:Connect(function(d)
				if isTriggerText(d) then
					task.wait() -- let it finish parenting
					killPopupFor(d)
				end
			end)
		end)
	end
	attachWatcher(pg)
	attachWatcher(cg)

	-- Instant sweep for anything already open at script load
	scanAndClose(pg)
	scanAndClose(cg)

	-- Safety-net sweep every 2s in case DescendantAdded ever misses
	while not Fluent.Unloaded and Fluent.GUI and Fluent.GUI.Parent do
		scanAndClose(pg)
		scanAndClose(cg)
		task.wait(2)
	end
end)


------------------------------------------------------------
-- Auto Sell inventory backlog (< 3B skip Divine, < 5B skip Eternal/Divine, weight>=1B skip)
-- Requires equip (AskWearTool) then SellPet on the held UID.
------------------------------------------------------------
task.spawn(function()
	local Remotes = require(ReplicatedStorage.Shared.Remotes)
	while not Fluent.Unloaded and Fluent.GUI and Fluent.GUI.Parent do
		if autoSellEnabled then
			-- Collect matching UIDs FIRST (cheap), then only bother with HIP
			-- pause if there is actually something to sell this tick.
			local toSell = {}
			pcall(function()
				local records = getMyOwnedEggs()
				for uid, rec in pairs(records) do
					if rec.Placement == nil then
						local rarity = getRarity(rec.AssetCategory)
						local rate = 0
						pcall(function()
							rate = AssetEarnings.RatePerSecond({
								Category = rec.AssetCategory,
								Scale = rec.AssetScale or 1,
								Mutations = rec.Mutations or {},
							})
						end)
						local weight = 0
						pcall(function()
							weight = AssetItems.WeightKg({
								Category = rec.AssetCategory,
								Scale = rec.AssetScale or 1,
								Mutations = rec.Mutations or {},
							})
						end)
						if weight >= 1_000_000_000 then
							-- skip: weight >= 1B kg
						elseif rate > 0 and rate < AUTO_SELL_TIER1_RATE and rarity ~= "Divine" then
							toSell[#toSell + 1] = uid
						elseif rate > 0 and rate >= AUTO_SELL_TIER1_RATE and rate < AUTO_SELL_TIER2_RATE and rarity ~= "Divine" and rarity ~= "Eternal" then
							toSell[#toSell + 1] = uid
						end
					end
				end
			end)

			if #toSell > 0 then
				withHipPaused(function()
					for _, uid in ipairs(toSell) do
						if not autoSellEnabled then break end
						pcall(function()
							Remotes.EggWorld.AskWearTool:InvokeServer(uid)
						end)
						task.wait(0.3)
						pcall(function()
							Remotes.PetSatchel.SellPet:FireServer({ uid })
						end)
						task.wait(0.5)
					end
				end)
			end
		end
		task.wait(3)
	end
end)

------------------------------------------------------------
-- Auto Place Eggs (toggle-driven, higher rate first)
------------------------------------------------------------
task.spawn(function()
	local Remotes = require(ReplicatedStorage.Shared.Remotes)

	local function findMyPlot()
		local plots = Workspace:FindFirstChild("Plots")
		if not plots then return nil end
		local stats = SaveModule.Peek()
		local myLevel = stats and stats.BaseUpgradeLevel or 0
		local candidates = {}
		for _, plot in ipairs(plots:GetChildren()) do
			if plot:GetAttribute("BaseUpgradeLevel") == myLevel then
				table.insert(candidates, plot)
			end
		end
		if #candidates == 1 then return candidates[1] end
		if #candidates == 0 then return nil end
		for _, plot in ipairs(candidates) do
			local loc = plot:FindFirstChild("LocalOfflineMoneyClaim")
			if loc then
				local area = loc:FindFirstChild("OfflineMoneyClaimArea")
				if area then
					local bb = area:FindFirstChild("OfflineMoneyClaimBillboard")
					if bb and bb.Enabled then return plot end
				end
			end
		end
		local char = LocalPlayer.Character
		local hrp = char and char:FindFirstChild("HumanoidRootPart")
		if hrp then
			local closest, closestDist = nil, math.huge
			for _, plot in ipairs(candidates) do
				local cp = plot:FindFirstChild("CenterPoint")
				if cp then
					local dist = (hrp.Position - cp.Position).Magnitude
					if dist < closestDist then closest, closestDist = plot, dist end
				end
			end
			if closest then return closest end
		end
		return candidates[1]
	end

	local function teleportToPlot(plot)
		local toUpdate = plot:FindFirstChild("ToUpdate")
		local target = toUpdate and toUpdate:FindFirstChild("PetArea")
		if not target then
			target = plot:FindFirstChild("CenterPoint")
			if toUpdate then target = toUpdate:FindFirstChild("CenterPoint") or target end
		end
		if not target then return end
		local char = LocalPlayer.Character
		local hrp = char and char:FindFirstChild("HumanoidRootPart")
		if hrp then
			hrp.CFrame = target.CFrame + Vector3.new(0, 3, 0)
		end
	end

	local function buildGrid()
		local spacing = 5
		local half = 60
		local positions = {}
		for z = -half, half, spacing do
			for x = -half, half, spacing do
				table.insert(positions, { x, z })
			end
		end
		table.sort(positions, function(a, b)
			return (a[1]*a[1] + a[2]*a[2]) < (b[1]*b[1] + b[2]*b[2])
		end)
		return positions
	end

	local MAX_PLACE_PER_TOGGLE = 10

	local function getUnplaced(divineOnly)
		local records = getMyOwnedEggs()
		local list = {}
		for uid, rec in pairs(records) do
			if rec.Placement == nil then
				if divineOnly then
					local rarity = getRarity(rec.AssetCategory)
					if rarity ~= "Divine" then continue end
				end
				local rate = 0
				pcall(function()
					rate = AssetEarnings.RatePerSecond({
						Category = rec.AssetCategory,
						Scale = rec.AssetScale or 1,
						Mutations = rec.Mutations or {},
					})
				end)
				table.insert(list, { uid = uid, rate = rate })
			end
		end
		table.sort(list, function(a, b) return a.rate > b.rate end)
		if not divineOnly then
			while #list > MAX_PLACE_PER_TOGGLE do
				table.remove(list)
			end
		end
		return list
	end

	local function tryPlaceAll(positions, unplaced, divineOnly)
		local gridIdx = 1
		local rejectStreak = 0
		local anyPlaced = false
		for _, egg in ipairs(unplaced) do
			if divineOnly then
				if not autoPlaceDivineEnabled then break end
			else
				if not autoPlaceEnabled then break end
			end
			local placed = false
			while gridIdx <= #positions do
				local pos = positions[gridIdx]
				gridIdx = gridIdx + 1
				local localCF = CFrame.new(pos[1], -0.4, pos[2])
				local ok, result = pcall(function()
					return Remotes.EggWorld.AskPlaceEgg:InvokeServer({
						Uid = egg.uid,
						LocalCFrame = localCF,
					})
				end)
				if ok and result == true then
					rejectStreak = 0
					placed = true
					anyPlaced = true
					break
				else
					rejectStreak = rejectStreak + 1
					if rejectStreak >= 30 then return anyPlaced end
				end
				task.wait(0.1)
			end
			if not placed then return anyPlaced end
			task.wait(0.3)
		end
		return anyPlaced
	end

	local function runPlacePass(divineOnly, toggleName, pauseKey)
		pcall(function()
			local myPlot = findMyPlot()
			if not myPlot then return end
			local unplaced = getUnplaced(divineOnly)
			if #unplaced == 0 then return end
			teleportToPlot(myPlot)
			task.wait(1)
			local ok = tryPlaceAll(buildGrid(), unplaced, divineOnly)
			if not ok then
				teleportToPlot(myPlot)
				task.wait(2)
				unplaced = getUnplaced(divineOnly)
				if #unplaced > 0 then
					tryPlaceAll(buildGrid(), unplaced, divineOnly)
				end
			end
		end)
		pcall(function()
			local t = Fluent.Options and Fluent.Options[toggleName]
			if t and t.SetValue then t:SetValue(false) end
		end)
	end

	local lastConsumedTrigger = 0
	local lastDivineTrigger = 0
	while not Fluent.Unloaded and Fluent.GUI and Fluent.GUI.Parent do
		task.wait(1)
		if autoPlaceEnabled and autoPlaceTrigger > lastConsumedTrigger then
			lastConsumedTrigger = autoPlaceTrigger
			task.wait(10)
			if not autoPlaceEnabled then continue end
			runPlacePass(false, "AutoPlaceToggle", "place")
		end
		if autoPlaceDivineEnabled and autoPlaceDivineTrigger > lastDivineTrigger then
			lastDivineTrigger = autoPlaceDivineTrigger
			task.wait(10)
			if not autoPlaceDivineEnabled then continue end
			runPlacePass(true, "AutoPlaceDivineToggle", "placeDivine")
		end
	end
end)

-- If toggle was persisted ON, seed one trigger so it runs after re-exec
task.spawn(function()
	task.wait(1) -- let NaruUI restore config
	if autoPlaceEnabled then
		autoPlaceTrigger = autoPlaceTrigger + 1
	end
	if autoPlaceDivineEnabled then
		autoPlaceDivineTrigger = autoPlaceDivineTrigger + 1
	end
end)

------------------------------------------------------------
-- Auto Hatch (toggle-driven) + Equip Best on any hatch
-- Runs immediately when toggled ON, then every 30 minutes.
------------------------------------------------------------
local function doAutoHatch()
	pcall(function()
		local Remotes = require(ReplicatedStorage.Shared.Remotes)
		local records = getMyOwnedEggs()
		local now = Workspace:GetServerTimeNow()

		local placed = {}
		for uid, rec in pairs(records) do
			if rec.Placement ~= nil then
				local speed = rec.GrowthSpeedMultiplier or 1
				local nightCredit = 0
				pcall(function()
					nightCredit = EggRecords.CurrentNightCredit(rec, now, speed)
				end)
				local remaining = 0
				pcall(function()
					remaining = EggRecords.GrowthSecondsRemaining(rec, now, speed, nightCredit, LocalPlayer)
				end)
				local rate = 0
				pcall(function()
					rate = AssetEarnings.RatePerSecond({
						Category = rec.AssetCategory,
						Scale = rec.AssetScale or 1,
						Mutations = rec.Mutations or {},
					})
				end)
				table.insert(placed, {
					uid = uid,
					rate = rate,
					remaining = remaining,
				})
			end
		end

		table.sort(placed, function(a, b) return a.rate > b.rate end)

		local hatched = 0
		for i, egg in ipairs(placed) do
			if i >= 2 and egg.remaining <= 0 then
				local ok1, r1 = pcall(function()
					return Remotes.EggWorld.AskHatch:InvokeServer(egg.uid)
				end)
				if ok1 and r1 == true then
					pcall(function()
						Remotes.EggWorld.AskFinishHatch:InvokeServer(egg.uid)
					end)
					hatched = hatched + 1
				end
				task.wait(0.3)
			end
		end
		if hatched > 0 then
			pcall(function()
				Remotes.Haul.WearBest:InvokeServer()
			end)
		end
	end)
end

task.spawn(function()
	while not Fluent.Unloaded and Fluent.GUI and Fluent.GUI.Parent do
		if autoHatchEnabled then
			doAutoHatch()
		end
		local fired = false
		local conn = autoHatchSignal.Event:Connect(function() fired = true end)
		for _ = 1, 180 do
			if fired or Fluent.Unloaded then break end
			task.wait(10)
		end
		conn:Disconnect()
	end
end)

------------------------------------------------------------
-- Auto-start monitoring loop
------------------------------------------------------------
task.spawn(function()
	while not Fluent.Unloaded and Fluent.GUI and Fluent.GUI.Parent do
		local ok, err = reportToMonitor()
		local ping = 0
		pcall(function()
			ping = math.floor((LocalPlayer:GetNetworkPing() or 0) * 1000)
		end)
		local pingStr = ping > 0 and (" " .. ping .. "ms") or ""
		if ok then
			monitorPara:SetContent("OK" .. pingStr)
		else
			monitorPara:SetContent("Gagal" .. pingStr)
		end
		task.wait(15)
	end
end)
