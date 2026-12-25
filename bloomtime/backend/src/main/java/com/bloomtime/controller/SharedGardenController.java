package com.bloomtime.controller;

import com.bloomtime.controller.PersonalGardenController.Move;
import com.bloomtime.controller.PersonalGardenController.Placement;
import com.bloomtime.service.PersonalGardenService;
import com.bloomtime.service.PersonalGardenService.GardenSnapshot;
import com.bloomtime.service.SharedGardenService;
import com.bloomtime.service.SharedGardenService.Invitation;
import com.bloomtime.service.SharedGardenService.Member;
import com.bloomtime.service.SharedGardenService.Role;
import com.bloomtime.service.SharedGardenService.Summary;
import com.bloomtime.service.SharedGardenService.Visibility;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/gardens")
public class SharedGardenController {
    private final SharedGardenService shared;
    private final PersonalGardenService layouts;

    public SharedGardenController(SharedGardenService shared, PersonalGardenService layouts) {
        this.shared = shared;
        this.layouts = layouts;
    }

    @GetMapping
    public List<Summary> discover(@AuthenticationPrincipal Long userId) {
        return shared.discover(userId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Summary create(@AuthenticationPrincipal Long userId, @Valid @RequestBody Settings request) {
        return shared.create(userId, request.name(), request.description(), request.visibility());
    }

    @PatchMapping("/{id}")
    public Summary update(@AuthenticationPrincipal Long userId, @PathVariable long id,
                          @Valid @RequestBody Settings request) {
        return shared.update(id, userId, request.name(), request.description(), request.visibility());
    }

    @PostMapping("/{id}/join")
    public Summary join(@AuthenticationPrincipal Long userId, @PathVariable long id) {
        return shared.joinPublic(id, userId);
    }

    @GetMapping("/{id}")
    public GardenSnapshot read(@AuthenticationPrincipal Long userId, @PathVariable long id) {
        return layouts.readShared(userId, id);
    }

    @PostMapping("/{id}/objects")
    public GardenSnapshot place(@AuthenticationPrincipal Long userId, @PathVariable long id,
                                @Valid @RequestBody Placement request) {
        return layouts.placeShared(userId, id, request.revision(), request.itemId(), request.row(), request.col());
    }

    @PatchMapping("/{id}/objects/{objectId}")
    public GardenSnapshot move(@AuthenticationPrincipal Long userId, @PathVariable long id,
                               @PathVariable long objectId, @Valid @RequestBody Move request) {
        return layouts.moveShared(userId, id, request.revision(), objectId, request.row(), request.col());
    }

    @DeleteMapping("/{id}/objects/{objectId}")
    public GardenSnapshot remove(@AuthenticationPrincipal Long userId, @PathVariable long id,
                                 @PathVariable long objectId, @RequestParam long revision) {
        return layouts.removeShared(userId, id, revision, objectId);
    }

    @GetMapping("/{id}/members")
    public List<Member> members(@AuthenticationPrincipal Long userId, @PathVariable long id) {
        return shared.members(id, userId);
    }

    @PatchMapping("/{id}/members/{memberId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changeRole(@AuthenticationPrincipal Long userId, @PathVariable long id,
                           @PathVariable long memberId, @Valid @RequestBody RoleChange request) {
        shared.changeRole(id, userId, memberId, request.role());
    }

    @DeleteMapping("/{id}/members/{memberId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@AuthenticationPrincipal Long userId, @PathVariable long id, @PathVariable long memberId) {
        shared.removeMember(id, userId, memberId);
    }

    @GetMapping("/{id}/invitations")
    public List<Invitation> invitations(@AuthenticationPrincipal Long userId, @PathVariable long id) {
        return shared.invitations(id, userId);
    }

    @PostMapping("/{id}/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    public Invitation invite(@AuthenticationPrincipal Long userId, @PathVariable long id) {
        return shared.invite(id, userId);
    }

    @DeleteMapping("/{id}/invitations/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(@AuthenticationPrincipal Long userId, @PathVariable long id, @PathVariable UUID code) {
        shared.revoke(id, userId, code);
    }

    @PostMapping("/invitations/redeem")
    public Summary redeem(@AuthenticationPrincipal Long userId, @Valid @RequestBody InviteCode request) {
        return shared.redeem(userId, request.code());
    }

    public record Settings(@NotBlank @Size(max = 80) String name, @NotNull @Size(max = 300) String description,
                           @NotNull Visibility visibility) {}

    public record RoleChange(@NotNull Role role) {}
    public record InviteCode(@NotNull UUID code) {}
}
